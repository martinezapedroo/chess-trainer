import { notifyDataSaved, onDataLoaded, parseObject, readObject, readText, writeObject } from './storage.js';

/** Progresso de um treino: guardado neste navegador e, com conta, igual em todos os aparelhos. */
export class ProgressStore {
  #key;
  #normalize;

  constructor(key, { normalize = data => data, onReload = () => {} } = {}) {
    this.#key = key;
    this.#normalize = normalize;
    this.data = normalize(readObject(key) || {});
    onDataLoaded(() => {
      if (this.#reload()) onReload();
    });
  }

  save() {
    writeObject(this.#key, this.data);
    notifyDataSaved();
  }

  #reload() {
    const text = readText(this.#key);
    const stored = text === null ? {} : parseObject(text);
    if (!stored) return false;
    this.data = this.#normalize(stored);
    return true;
  }
}
