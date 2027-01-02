import { StorageKey, notifyDataLoaded, readObject, readText, writeObject, writeText } from '../shared/storage.js';
import { Part, fingerprint, isSame, mergeGames, mergePart } from './merge.js';

/**
 * O progresso deste aparelho, dividido nas partes que vão para a conta.
 * As partidas ficam espalhadas em várias partes porque um documento do Firestore tem limite de tamanho.
 */

const PROGRESS_KEYS = {
  [Part.COURSES]: StorageKey.COURSES,
  [Part.TACTICS]: StorageKey.TACTICS,
  [Part.MIDDLEGAME]: StorageKey.MIDDLEGAME,
};
const PREFERENCE_KEYS = [
  StorageKey.APPEARANCE, StorageKey.GRADE_MOVES, StorageKey.BOT, StorageKey.HIDE_SUGGESTIONS, StorageKey.SHOW_PLAN, StorageKey.SHOW_ARROWS,
];
const SHARD_COUNT = 8;
const GAME_SHARDS = Array.from({ length: SHARD_COUNT }, (_, index) => `g${index}`);

export const PARTS = [...Object.keys(PROGRESS_KEYS), Part.PREFERENCES, Part.GAMES_META, ...GAME_SHARDS];
const TRAINING_KEYS = [...Object.values(PROGRESS_KEYS), StorageKey.GAMES];
const SYNCED_KEYS = [...TRAINING_KEYS, ...PREFERENCE_KEYS];

export const isSyncedKey = key => SYNCED_KEYS.includes(key);
export const isGameShard = part => GAME_SHARDS.includes(part);

const shardOf = gameId =>
  GAME_SHARDS[[...gameId].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7) % SHARD_COUNT];

/** missing marca o que não existe aqui (navegador limpo), para não ser lido como "apagado". */
export function readLocalData() {
  const data = {};
  const missing = new Set();
  Object.entries(PROGRESS_KEYS).forEach(([part, key]) => {
    data[part] = readObject(key) || {};
    if (!readObject(key)) missing.add(part);
  });
  data[Part.PREFERENCES] = readPreferences();
  if (!Object.keys(data[Part.PREFERENCES]).length) missing.add(Part.PREFERENCES);
  const library = readObject(StorageKey.GAMES);
  if (!library) [Part.GAMES_META, ...GAME_SHARDS].forEach(part => missing.add(part));
  Object.assign(data, splitLibrary(library || {}));
  return { data, missing };
}

const readPreferences = () =>
  Object.fromEntries(PREFERENCE_KEYS.map(key => [key, readText(key)]).filter(([, text]) => text !== null));

function splitLibrary({ games = [], ...meta }) {
  const shards = Object.fromEntries(GAME_SHARDS.map(shard => [shard, {}]));
  games.forEach(game => { shards[shardOf(game.id)][game.id] = game; });
  return { [Part.GAMES_META]: meta, ...shards };
}

/** Grava só as partes que mudaram em relação a current, e avisa os treinos. */
export function writeLocalData(next, current) {
  const changed = Object.keys(next).filter(part => !isSame(next[part], current[part]));
  if (!changed.length) return;
  changed.filter(part => part in PROGRESS_KEYS).forEach(part => writeObject(PROGRESS_KEYS[part], next[part]));
  if (changed.includes(Part.PREFERENCES)) writePreferences(next[Part.PREFERENCES]);
  if (changed.some(part => part === Part.GAMES_META || isGameShard(part))) writeLibrary({ ...current, ...next });
  notifyDataLoaded();
}

const writePreferences = preferences => Object.entries(preferences)
  .filter(([key]) => PREFERENCE_KEYS.includes(key))
  .forEach(([key, text]) => writeText(key, text));

const writeLibrary = data => writeObject(StorageKey.GAMES, {
  ...data[Part.GAMES_META],
  games: GAME_SHARDS.flatMap(shard => Object.values(data[shard])),
});

export function hasTrainingData() {
  const { data } = readLocalData();
  const hasMiddlegame = Boolean(data[Part.MIDDLEGAME].count);
  return hasMiddlegame || [Part.COURSES, Part.TACTICS, ...GAME_SHARDS].some(part => Object.keys(data[part]).length > 0);
}

const removeKeys = keys => keys.forEach(key => localStorage.removeItem(key));
export const clearTrainingData = () => removeKeys(TRAINING_KEYS);

/** Tira tudo o que é da pessoa deste aparelho. */
export const clearAllData = () => removeKeys(Object.values(StorageKey));

/** O que se guarda de cada parte para a próxima comparação; das partidas, só as impressões digitais. */
export const baseOf = (part, value) => (isGameShard(part)
  ? Object.fromEntries(Object.entries(value).map(([id, game]) => [id, fingerprint(game)])) : value);

/** Junta as partes pedidas. base e remote têm só o que existe. */
export function mergeData(parts, { base, local, remote }) {
  const merged = {};
  const localMeta = local[Part.GAMES_META];
  const remoteMeta = remote[Part.GAMES_META] || {};
  const baseMeta = base[Part.GAMES_META];
  if (parts.includes(Part.GAMES_META)) merged[Part.GAMES_META] = mergePart(Part.GAMES_META, baseMeta, localMeta, remoteMeta);
  const wasWiped = meta => Boolean(baseMeta) && (meta.wiped || 0) !== (baseMeta.wiped || 0);
  const removals = {
    removedIds: new Set((merged[Part.GAMES_META] || localMeta).gone || []),
    wipedLocally: wasWiped(localMeta),
    wipedRemotely: wasWiped(remoteMeta),
  };
  parts.filter(part => part !== Part.GAMES_META).forEach(part => {
    merged[part] = isGameShard(part)
      ? mergeGames(base[part] || {}, local[part], remote[part] || {}, removals)
      : mergePart(part, base[part], local[part], remote[part] || {});
  });
  return merged;
}
