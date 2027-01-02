import { PARTS, baseOf, isGameShard, mergeData, readLocalData, writeLocalData } from './local-data.js';
import { Part, isSame } from './merge.js';
import { readSyncRecord, updateSyncRecord } from './sync-record.js';

export const SyncStatus = Object.freeze({ IDLE: 'idle', SAVING: 'busy', SAVED: 'ok', OFFLINE: 'off', FAILED: 'err' });

const PAUSE_AFTER_CHANGE = 4000;
const MAX_WAIT = 30000;
const RETRY_DELAY = 60000;
const RECENT_SYNC = 30000;

const ERROR_TEXTS = {
  'resource-exhausted': 'O limite gratuito de hoje acabou. O site tenta de novo amanhã.',
  'permission-denied': 'O banco recusou o acesso. Confira as regras no console do Firebase.',
};
const DEFAULT_ERROR_TEXT = 'Não consegui salvar na conta agora.';
const NETWORK_ERROR = /unavailable|network|deadline/;

/** Mantém este aparelho e a conta iguais. client: ver firebase-client.js. */
export class Synchronizer {
  status = SyncStatus.IDLE;
  savedAt = 0;
  errorText = '';
  #client = null;
  #uid = null;
  #onChange;
  #running = null;
  #mustRepeat = false;
  #timer = null;
  #waitingSince = 0;

  constructor(onChange) {
    this.#onChange = onChange;
  }

  get isActive() { return Boolean(this.#uid); }

  start(client, uid) {
    this.#client = client;
    this.#uid = uid;
    return this.sync();
  }

  /** Nada mais é enviado a partir daqui. Resolve quando o envio em andamento termina. */
  async stop() {
    clearTimeout(this.#timer);
    this.#timer = null;
    this.#uid = null;
    this.status = SyncStatus.IDLE;
    await this.#running;
  }

  /** Espera uma pausa nas mudanças, mas nunca mais que MAX_WAIT. */
  schedule() {
    if (!this.isActive) return;
    this.#waitingSince ||= Date.now();
    const remaining = this.#waitingSince + MAX_WAIT - Date.now();
    this.#syncAfter(Math.max(0, Math.min(PAUSE_AFTER_CHANGE, remaining)));
  }

  syncPending() {
    if (this.#timer) this.sync();
  }

  syncIfStale() {
    if (Date.now() - this.savedAt > RECENT_SYNC) this.sync();
  }

  sync() {
    clearTimeout(this.#timer);
    this.#timer = null;
    this.#waitingSince = 0;
    if (!this.isActive) return Promise.resolve();
    if (this.#running) {
      this.#mustRepeat = true;
      return this.#running;
    }
    this.#setStatus(SyncStatus.SAVING);
    this.#running = this.#syncUntilSettled().finally(() => {
      this.#running = null;
      this.#onChange();
    });
    return this.#running;
  }

  #syncAfter(delay) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.sync(), delay);
  }

  #setStatus(status) {
    this.status = status;
    this.#onChange();
  }

  async #syncUntilSettled() {
    try {
      do {
        this.#mustRepeat = false;
        await this.#syncOnce();
      } while (this.#mustRepeat);
      if (!this.isActive) return;
      Object.assign(this, { status: SyncStatus.SAVED, savedAt: Date.now(), errorText: '' });
    } catch (error) {
      console.warn('sincronização', error);
      if (!this.isActive) return;
      const code = error.code || '';
      this.status = navigator.onLine === false || NETWORK_ERROR.test(code) ? SyncStatus.OFFLINE : SyncStatus.FAILED;
      this.errorText = ERROR_TEXTS[code] ?? DEFAULT_ERROR_TEXT;
      this.#syncAfter(RETRY_DELAY);
    }
  }

  async #syncOnce() {
    const uid = this.#uid;
    const sent = readLocalData();
    const record = readSyncRecord();
    const result = await this.#client.runTransaction(uid, transaction => exchange(transaction, sent, record));
    if (!result || this.#uid !== uid) return;
    const { parts, merged, versions } = result;
    applyMerged(parts, merged, sent.data);
    updateSyncRecord({ uid, on: true, vers: versions, base: { ...readSyncRecord().base, ...basesOf(parts, merged) } });
  }
}

const basesOf = (parts, data) => Object.fromEntries(parts.map(part => [part, baseOf(part, data[part])]));

/** Troca com a conta as partes que mudaram em algum dos lados; null quando não há nenhuma. */
async function exchange(transaction, { data: local, missing }, record) {
  const storedVersions = await transaction.readVersions();
  const versions = storedVersions || {};
  // conta nova (ou apagada): nada do que há aqui pode ser tratado como "removido lá"
  const seenVersions = (storedVersions && record.vers) || {};
  const base = storedVersions ? knownBases(record, missing) : {};
  const parts = partsToExchange({ local, base, versions, seenVersions });
  if (!parts.length) return null;

  const remote = await transaction.readParts(parts);
  const merged = mergeData(parts, { base, local, remote });
  const changed = parts.filter(part => remote[part] === undefined || !isSame(merged[part], remote[part]));
  changed.forEach(part => { versions[part] = (versions[part] || 0) + 1; });
  if (changed.length) transaction.writeParts(Object.fromEntries(changed.map(part => [part, merged[part]])), versions);
  return { parts, merged, versions };
}

const knownBases = ({ base = {} }, missing) =>
  Object.fromEntries(PARTS.filter(part => !missing.has(part) && base[part] !== undefined).map(part => [part, base[part]]));

function partsToExchange({ local, base, versions, seenVersions }) {
  const changedHere = part => (base[part] === undefined
    ? Object.keys(local[part]).length > 0 || Boolean(versions[part])
    : !isSame(baseOf(part, local[part]), base[part]));
  const parts = PARTS.filter(part => versions[part] !== seenVersions[part] || changedHere(part));
  const needsMeta = parts.some(isGameShard) && !parts.includes(Part.GAMES_META);
  return needsMeta ? [...parts, Part.GAMES_META] : parts;
}

/** Se algo mudou aqui durante o envio, junta de novo por cima em vez de sobrescrever. */
function applyMerged(parts, merged, sent) {
  const { data: current } = readLocalData();
  const remerged = mergeData(parts, { base: basesOf(parts, sent), local: current, remote: merged });
  const next = Object.fromEntries(parts.map(part => [part, isSame(current[part], sent[part]) ? merged[part] : remerged[part]]));
  writeLocalData(next, current);
}
