import { StorageKey, readObject, writeObject } from '../shared/storage.js';

/**
 * O que este aparelho lembra da última sincronização:
 * uid: conta; on: está conectado?; vers: { parte: versão na conta }; base: { parte: conteúdo sincronizado }
 */
export const readSyncRecord = () => readObject(StorageKey.ACCOUNT) || {};
export const updateSyncRecord = changes => writeObject(StorageKey.ACCOUNT, { ...readSyncRecord(), ...changes });

/** Recomeça do zero com esta conta: tudo o que houver aqui e lá será somado. */
export const startSyncRecord = uid => writeObject(StorageKey.ACCOUNT, { uid, on: true, vers: {}, base: {} });
export const removeSyncRecord = () => localStorage.removeItem(StorageKey.ACCOUNT);
