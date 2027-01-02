import { connectFirebase, isConfigured } from './firebase-client.js';
import { PARTS, clearAllData, clearTrainingData, hasTrainingData } from './local-data.js';
import { readSyncRecord, removeSyncRecord, startSyncRecord, updateSyncRecord } from './sync-record.js';
import { SyncStatus, Synchronizer } from './synchronizer.js';
import { notifyDataLoaded } from '../shared/storage.js';

const SIGN_IN_ERRORS = [
  [/popup-closed|cancelled/, ''], // a própria pessoa desistiu
  [/popup-blocked/, 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.'],
  [/unauthorized-domain|operation-not-supported/, 'O login só funciona no site público.'],
  [/network/, 'Sem conexão com o Google. Confira a internet e tente de novo.'],
  [/./, 'Não consegui entrar. Tente de novo.'],
];

/** Entrar, sair e apagar a conta. Sem conta, nada sai do navegador. */
export class Account {
  user = null;
  isSigningIn = false;
  hasOtherAccountData = false; // este aparelho tem progresso de outra conta: falta a pessoa decidir o que fazer
  hasUnsavedData = false;      // tentou sair, mas as últimas mudanças não chegaram à conta
  note = '';
  #client = null;
  #connecting = null;
  #listeners;

  constructor(listeners) {
    this.#listeners = listeners;
    this.synchronizer = new Synchronizer(() => listeners.changed());
  }

  get isConfigured() { return isConfigured; }
  get isReady() { return Boolean(this.#client); }
  get wasConnected() { return isConfigured && Boolean(readSyncRecord().on); }

  async connect() {
    this.#connecting ||= connectFirebase();
    try {
      const client = await this.#connecting;
      if (this.#client) return;
      this.#client = client;
      client.onUserChange(user => this.#changeUser(user));
    } catch (error) {
      this.#connecting = null;
      throw error;
    }
  }

  async reconnect() {
    try {
      await this.connect();
    } catch (error) {
      console.warn('conta', error);
      this.synchronizer.status = SyncStatus.OFFLINE;
      this.#listeners.changed();
    }
  }

  #changeUser(user) {
    this.user = user;
    if (!user) this.#forgetUser();
    else this.#welcomeUser(user);
  }

  #forgetUser() {
    if (readSyncRecord().on) updateSyncRecord({ on: false });
    this.hasOtherAccountData = false;
    this.synchronizer.stop();
    this.#listeners.changed();
  }

  #welcomeUser({ uid }) {
    const { uid: previousUid } = readSyncRecord();
    const isOtherAccount = Boolean(previousUid) && previousUid !== uid;
    if (isOtherAccount && hasTrainingData()) {
      this.hasOtherAccountData = true; // não misturar sem perguntar
      this.#listeners.needsAttention();
      return;
    }
    if (previousUid === uid) updateSyncRecord({ on: true });
    else startSyncRecord(uid);
    this.#startSync();
  }

  #startSync() {
    this.hasOtherAccountData = false;
    this.#listeners.changed();
    this.synchronizer.start(this.#client, this.user.uid);
  }

  // ---------- ações da pessoa ----------

  async signIn() {
    this.note = '';
    const signingIn = this.#client.signIn(); // a janela do Google precisa abrir no próprio clique
    this.isSigningIn = true;
    this.#listeners.changed();
    try {
      await signingIn;
    } catch (error) {
      this.note = SIGN_IN_ERRORS.find(([pattern]) => pattern.test(error.code || 'desconhecido'))[1];
      if (this.note) console.warn('login', error);
    }
    this.isSigningIn = false;
    this.#listeners.changed();
  }

  cancelSignIn() {
    this.note = '';
    return this.#client.signOut();
  }

  joinLocalData() {
    startSyncRecord(this.user.uid);
    this.#startSync();
  }

  useOnlyAccountData() {
    clearTrainingData();
    startSyncRecord(this.user.uid);
    notifyDataLoaded();
    this.#startSync();
  }

  /** Sair tira os dados da pessoa deste aparelho, mas só depois de garantir que estão na conta. */
  async signOut() {
    this.note = '';
    await this.synchronizer.sync();
    if (this.synchronizer.status === SyncStatus.SAVED) {
      await this.signOutAnyway();
      return;
    }
    this.hasUnsavedData = true;
    this.#listeners.changed();
  }

  async signOutAnyway() {
    this.synchronizer.stop();
    try {
      await this.#client.signOut();
    } catch (error) {
      console.warn('sair', error);
      this.note = 'Não consegui sair. Tente de novo.';
      this.#startSync();
      return;
    }
    clearAllData();
    location.reload(); // zera também o que os treinos têm na memória
  }

  staySignedIn() {
    this.hasUnsavedData = false;
    this.#listeners.changed();
  }

  async deleteAccount() {
    this.note = '';
    const { uid } = this.user;
    try {
      await this.#client.confirmIdentity(this.user);
      await this.synchronizer.stop(); // nada pode ser reenviado enquanto apaga
      await this.#client.deleteAccount(uid, PARTS);
      removeSyncRecord();
    } catch (error) {
      console.warn('apagar conta', error);
      this.note = /popup/.test(error.code || '')
        ? 'Para apagar, confirme sua conta na janela do Google.' : 'Não consegui apagar a conta. Tente de novo.';
      this.#startSync();
    }
  }
}
