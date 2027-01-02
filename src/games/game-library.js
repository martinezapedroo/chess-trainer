import { unique } from '../shared/collections.js';
import { StorageKey, notifyDataSaved, onDataLoaded, parseObject, readObject, readText, writeObject } from '../shared/storage.js';
import { gameIdOf } from './importing/pgn.js';

/** Quantas partidas entram de cada vez na análise com o motor. */
export const ANALYSIS_BATCH = 20;

/**
 * Partidas guardadas neste navegador e o progresso do treino com elas. Formato gravado:
 *
 * me: [nomes do usuário]; n: contador de chegada; cc: { user, pace, last, at } da última busca no Chess.com
 * games: [{ id, n, white, black, we, be: ratings, date, time, tc: ritmo, result, end, sans, clk, color: lado do usuário,
 *           r: relatório (ver analyze-game.js), o: abertura, lite: guardada sem análise, src, pace }]
 * done: { 'partida:meio-lance': { ok, first } } erros treinados; man: { assunto: [partidas] } marcados à mão
 * gone: [partidas apagadas]; wiped: quando tudo foi apagado; ovPace e ovDays: filtros do relatório geral
 */
export class GameLibrary {
  #data;
  #onStorageFull;

  constructor({ onReload, onStorageFull }) {
    this.#data = withDefaults(readObject(StorageKey.GAMES) || {});
    this.#onStorageFull = onStorageFull;
    onDataLoaded(() => {
      if (this.#reload()) onReload();
    });
  }

  save() {
    const isSaved = writeObject(StorageKey.GAMES, this.#data);
    if (isSaved) notifyDataSaved();
    else this.#onStorageFull();
    return isSaved;
  }

  // ---------- consultas ----------

  get games() { return this.#data.games; }
  get players() { return this.#data.me; }
  get lastImport() { return this.#data.cc; }
  get hasUnanalyzed() { return this.games.some(isWaiting); }
  get waitingGames() { return this.newestFirst().filter(isWaiting); }
  get heldBackCount() { return this.games.filter(game => game.lite).length; }
  get gamesWithoutSide() { return this.games.filter(game => !game.color); }

  findById(id) {
    return this.games.find(game => game.id === id);
  }

  newestFirst() {
    return [...this.games].sort((a, b) => compareText(playedAt(b), playedAt(a)) || b.n - a.n);
  }

  analyzed() {
    return this.newestFirst().filter(game => game.r);
  }

  // ---------- partidas ----------

  /** Devolve a partida nova, ou null se ela já estava guardada; nesse caso aproveita só os dados que faltavam. */
  add(game, { color = null, ...extra } = {}) {
    const id = gameIdOf(game);
    const existing = this.games.find(each => each.id === id || contentOf(each) === contentOf(game));
    if (existing) {
      if (game.clk && !existing.clk) existing.clk = game.clk;
      Object.assign(existing, extra);
      return null;
    }
    this.#data.n = (this.#data.n || 0) + 1;
    const { white, black, we, be, date, time, tc, result, end, sans, clk } = game;
    const added = { id, n: this.#data.n, white, black, we, be, date, time, tc, result, end, sans, color, r: null, ...(clk ? { clk } : {}), ...extra };
    this.games.push(added);
    this.#data.gone = this.#data.gone.filter(each => each !== id);
    return added;
  }

  wasRemoved(game) {
    return this.#data.gone.includes(gameIdOf(game));
  }

  remove(game) {
    this.#data.games = this.games.filter(each => each !== game);
    this.#data.gone.push(game.id);
  }

  removeAll() {
    Object.assign(this.#data, { cc: null, gone: [], wiped: Date.now(), games: [], done: {}, man: {}, me: [] });
  }

  /** Só as mais recentes entram na fila do motor; as outras esperam o usuário pedir. Devolve quantas esperam. */
  holdBackOlder(addedGames) {
    const older = this.newestFirst().filter(game => addedGames.includes(game)).slice(ANALYSIS_BATCH);
    older.forEach(game => { game.lite = true; });
    return older.length;
  }

  releaseNextBatch() {
    this.releaseBatch(this.newestFirst().filter(game => game.lite));
  }

  /** As mais recentes entre as pedidas, até o tamanho de um lote. games: mais nova primeiro. */
  releaseBatch(games) {
    games.slice(0, ANALYSIS_BATCH).forEach(game => this.release(game));
  }

  release(game) {
    delete game.lite;
  }

  // ---------- quem é o usuário ----------

  addPlayer(name) {
    if (!this.players.includes(name)) this.players.push(name);
  }

  /** Descobre o lado do usuário nas partidas em que só um dos nomes é dele. */
  assignKnownSides() {
    this.gamesWithoutSide.forEach(game => {
      const isWhite = this.players.includes(game.white);
      const isBlack = this.players.includes(game.black);
      if (isWhite !== isBlack) game.color = isWhite ? 'w' : 'b';
    });
  }

  /** As partidas do nome antigo voltam para a fila, agora pelo outro lado. */
  forgetPlayer() {
    const oldNames = this.players;
    Object.assign(this.#data, { me: [], cc: null });
    this.games
      .filter(game => oldNames.includes(game.white) || oldNames.includes(game.black))
      .forEach(game => Object.assign(game, { color: null, r: null }));
  }

  rememberImport({ user, pace, lastGameAt }) {
    this.#data.cc = { user, pace, last: lastGameAt, at: Date.now() };
  }

  // ---------- treino ----------

  isTrained(game, mistake) {
    return Boolean(this.#data.done[mistakeKey(game, mistake)]?.ok);
  }

  /** Conta como treinado quando sai sem ajuda; uma ajuda depois disso não apaga o que já foi feito. */
  recordTraining(game, mistake, { wasHelped, isClean }) {
    const isOk = !wasHelped || this.isTrained(game, mistake);
    this.#data.done[mistakeKey(game, mistake)] = { ok: isOk, first: isClean };
    this.save();
  }

  isTopicPractised(topicId, gameId) {
    return (this.#data.man[topicId] || []).includes(gameId);
  }

  setTopicPractised(topicId, gameIds, isPractised) {
    const current = this.#data.man[topicId] || [];
    this.#data.man[topicId] = isPractised ? unique([...current, ...gameIds]) : current.filter(id => !gameIds.includes(id));
    this.save();
  }

  // ---------- filtros do relatório geral ----------

  get overviewFilter() { return { pace: this.#data.ovPace, days: this.#data.ovDays }; }

  setOverviewFilter({ pace = this.#data.ovPace, days = this.#data.ovDays }) {
    if (pace !== undefined) this.#data.ovPace = pace;
    if (days !== undefined) this.#data.ovDays = days;
    this.save();
  }

  // ---------- dados trazidos pela conta ou por outra aba ----------

  /** Troca os dados no lugar, para não soltar a partida aberta nem a análise em curso. */
  #reload() {
    const text = readText(StorageKey.GAMES);
    if (text === JSON.stringify(this.#data)) return false;
    const stored = text === null ? {} : parseObject(text);
    if (!stored) return false;
    const current = new Map(this.games.map(game => [game.id, game]));
    const games = (stored.games || []).map(game => (current.has(game.id) ? syncObject(current.get(game.id), game) : game));
    this.#data = withDefaults({ ...stored, games });
    return true;
  }
}

const withDefaults = data => ({ ...data, me: data.me || [], games: data.games || [], done: data.done || {}, man: data.man || {}, gone: data.gone || [] });

const isWaiting = game => !game.r && game.color && !game.lite;
const playedAt = ({ date, time }) => `${date || ''} ${time || ''}`;
const compareText = (a, b) => (a > b ? 1 : a < b ? -1 : 0);
const contentOf = ({ white, black, sans }) => [white, black, sans.join(' ')].join('|').toLowerCase();

export const mistakeKey = (game, mistake) => `${game.id}:${mistake.ply}`;

function syncObject(target, source) {
  const isSame = key => JSON.stringify(target[key]) === JSON.stringify(source[key]);
  Object.keys(target).filter(key => !(key in source)).forEach(key => delete target[key]);
  Object.keys(source).filter(key => !isSame(key)).forEach(key => { target[key] = source[key]; });
  return target;
}
