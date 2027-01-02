const ENGINE_BUILDS = [
  { kind: 'wasm', url: 'engine/stockfish-19-lite-single.js', timeout: 12000 },
  { kind: 'asm', url: 'engine/stockfish-19-asm.js', timeout: 25000 }, // mais lenta, para navegadores sem WebAssembly
];
const MAX_SKILL = 20;

/**
 * Conversa com o Stockfish em um Web Worker. As buscas entram em uma fila e rodam uma por vez.
 *
 * job: { tag, fen, multipv, depth, movetime, skill, priority, onInfo(lines, depth) }
 * Cada linha devolvida é { depth, cp, mate, pv }, sempre do ponto de vista das brancas.
 */
export class UciEngine {
  ready = false;
  failed = false;
  kind = null;
  #worker = null;
  #current = null;
  #queue = [];

  async init() {
    for (const build of ENGINE_BUILDS) {
      try {
        await this.#boot(build);
        this.kind = build.kind;
        this.ready = true;
        return true;
      } catch (error) {
        console.warn('[engine] falhou', build.url, error.message);
        this.#discardWorker();
      }
    }
    this.failed = true;
    return false;
  }

  /** Resolve com { lines, best, depth }, ou com null quando a busca é cancelada. */
  run(job) {
    return new Promise(resolve => {
      const search = { multipv: 1, skill: MAX_SKILL, ...job, resolve, lines: [], depthReached: 0, turn: job.fen.split(' ')[1] };
      if (job.priority) this.#queue.unshift(search);
      else this.#queue.push(search);
      this.#startNext();
    });
  }

  /** Cancela as buscas com esta etiqueta, inclusive a que estiver em andamento. */
  cancel(tag) {
    const cancelled = this.#queue.filter(search => search.tag === tag);
    this.#queue = this.#queue.filter(search => search.tag !== tag);
    cancelled.forEach(search => search.resolve(null));
    if (this.#current?.tag !== tag || this.#current.isCancelled) return;
    this.#current.isCancelled = true;
    this.#send('stop');
  }

  #boot({ url, timeout }) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), timeout);
      const fail = error => {
        clearTimeout(timer);
        reject(error);
      };
      try {
        this.#worker = new Worker(url);
      } catch (error) {
        fail(error);
        return;
      }
      this.#worker.onerror = event => fail(new Error(event.message || 'worker error'));
      this.#worker.onmessage = ({ data }) => {
        if (data === 'uciok') this.#send('isready');
        if (data !== 'readyok') return;
        clearTimeout(timer);
        this.#worker.onmessage = message => this.#receive(String(message.data));
        resolve();
      };
      this.#send('uci');
    });
  }

  #discardWorker() {
    this.#worker?.terminate();
    this.#worker = null;
  }

  #send(command) {
    this.#worker?.postMessage(command);
  }

  #startNext() {
    if (!this.ready || this.#current || !this.#queue.length) return;
    const search = this.#queue.shift();
    this.#current = search;
    this.#send(`setoption name MultiPV value ${search.multipv}`);
    this.#send(`setoption name Skill Level value ${search.skill}`);
    this.#send(`position fen ${search.fen}`);
    this.#send(['go', search.depth && `depth ${search.depth}`, search.movetime && `movetime ${search.movetime}`].filter(Boolean).join(' '));
  }

  #receive(message) {
    if (!this.#current) return;
    if (message.startsWith('bestmove')) this.#finish(message.split(' ')[1]);
    else if (isCompleteInfo(message)) this.#update(parseInfo(message, this.#current.turn));
  }

  #update(info) {
    if (!info) return;
    const search = this.#current;
    search.lines[info.index] = info.line;
    search.depthReached = Math.max(search.depthReached, info.line.depth);
    const lines = search.lines.filter(Boolean);
    const isLastLine = info.index === search.multipv - 1 || lines.length === search.multipv;
    if (isLastLine && search.onInfo && !search.isCancelled) search.onInfo(lines, info.line.depth);
  }

  #finish(best) {
    const search = this.#current;
    this.#current = null;
    search.resolve(search.isCancelled ? null : { lines: search.lines.filter(Boolean), best, depth: search.depthReached });
    this.#startNext();
  }
}

const isCompleteInfo = message => message.startsWith('info ') && message.includes(' pv ') && !message.includes('bound');

function parseInfo(message, turn) {
  const tokens = message.split(' ');
  const valueAfter = name => tokens[tokens.indexOf(name) + 1];
  const scoreAt = tokens.indexOf('score');
  if (scoreAt < 0) return null;
  const isMateScore = tokens[scoreAt + 1] !== 'cp';
  const value = Number(tokens[scoreAt + 2]);
  const forWhite = turn === 'w' ? value : -value;
  return {
    index: tokens.includes('multipv') ? Number(valueAfter('multipv')) - 1 : 0,
    line: {
      depth: Number(valueAfter('depth')),
      cp: isMateScore ? null : forWhite,
      mate: isMateScore ? forWhite : null,
      pv: tokens.slice(tokens.indexOf('pv') + 1),
    },
  };
}
