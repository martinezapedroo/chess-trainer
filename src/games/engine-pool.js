import { wait } from '../shared/dom.js';
import { ServiceName, findService } from '../shared/services.js';

const SEARCH_TAG = 'rep';
const CHECK_INTERVAL = 250;
const MAX_CHECKS = 120;
const CHECKS_BEFORE_SETTLING = 8; // depois disso, um motor só já serve

/** Os motores da página dividem as posições a avaliar. */
class EnginePool {
  #engines = [];
  #busy = new Set();
  #jobs = [];

  get isEmpty() { return !this.#engines.length; }

  /** A versão sem WebAssembly pede análises mais rasas. */
  get isSlow() { return this.#engines[0]?.kind === 'asm'; }

  async load() {
    this.#engines = await waitForEngines();
  }

  /** Resolve com as linhas do motor, ou com null quando a busca é cancelada. */
  evaluate(fen, { depth, isUrgent = false }) {
    return new Promise(resolve => {
      const job = { fen, depth, resolve };
      if (isUrgent) this.#jobs.unshift(job);
      else this.#jobs.push(job);
      this.#startNext();
    });
  }

  cancelAll() {
    this.#jobs.splice(0).forEach(({ resolve }) => resolve(null));
    this.#engines.forEach(engine => engine.cancel(SEARCH_TAG));
  }

  #startNext() {
    this.#engines.filter(engine => !this.#busy.has(engine)).forEach(engine => {
      const job = this.#jobs.shift();
      if (job) this.#run(engine, job);
    });
  }

  async #run(engine, { fen, depth, resolve }) {
    this.#busy.add(engine);
    const result = await engine.run({ tag: SEARCH_TAG, fen, depth });
    this.#busy.delete(engine);
    resolve(result && result.lines);
    this.#startNext();
  }
}

/** Lista vazia quando nenhum motor funciona neste navegador. */
async function waitForEngines() {
  for (let check = 0; check < MAX_CHECKS; check++) {
    const engines = findService(ServiceName.PLAY)?.analysisEngines ?? [];
    const ready = engines.filter(engine => engine.ready);
    const isSettled = ready.length === engines.length || check > CHECKS_BEFORE_SETTLING;
    if (ready.length && isSettled) return ready;
    if (engines.length && engines.every(engine => engine.failed)) return [];
    await wait(CHECK_INTERVAL);
  }
  return [];
}

export const enginePool = new EnginePool();
