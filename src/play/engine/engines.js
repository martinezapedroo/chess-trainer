import { Chess } from '../../chess/chess.js';
import { positionKey } from '../../shared/position.js';
import { UciEngine } from './uci-engine.js';

/** Um motor acompanha a posição da tela; o outro avalia lances e joga pelo bot, sem interromper o primeiro. */
export const liveEngine = new UciEngine();
export const helperEngine = new UciEngine();

export const SearchTag = Object.freeze({ LIVE: 'live', GRADING: 'cls', OPPONENT: 'opp' });

const CHECKMATE_CENTIPAWNS = 10000;
const GAME_OVER_DEPTH = 99;
const evaluations = new Map();

export const cachedEvaluation = fen => evaluations.get(positionKey(fen));

/** Guarda a avaliação, a não ser que já exista uma mais profunda da mesma posição. */
export function cacheEvaluation(fen, { lines, best, depth }) {
  if (!lines.length) return;
  const previous = cachedEvaluation(fen);
  if (previous && previous.depth > depth) return;
  const [{ cp, mate, pv }] = lines;
  evaluations.set(positionKey(fen), { score: { cp, mate }, best: best || pv[0], depth, lines });
}

/** Avaliação com pelo menos a profundidade pedida, ou null se o motor não puder responder. */
export async function evaluatePosition(fen, depth) {
  const cached = cachedEvaluation(fen);
  if (cached && cached.depth >= depth) return cached;
  const game = new Chess(fen);
  if (game.isGameOver()) return cacheFinishedGame(game);
  if (!helperEngine.ready) return null;
  const result = await helperEngine.run({ tag: SearchTag.GRADING, fen, depth });
  if (!result) return null;
  cacheEvaluation(fen, result);
  return cachedEvaluation(fen);
}

function cacheFinishedGame(game) {
  const winnerSign = game.turn() === 'w' ? -1 : 1;
  const cp = game.isCheckmate() ? winnerSign * CHECKMATE_CENTIPAWNS : 0;
  const evaluation = { score: { cp, mate: null }, best: null, depth: GAME_OVER_DEPTH };
  evaluations.set(positionKey(game.fen()), evaluation);
  return evaluation;
}

export function cancelAllSearches() {
  liveEngine.cancel(SearchTag.LIVE);
  helperEngine.cancel(SearchTag.OPPONENT);
  helperEngine.cancel(SearchTag.GRADING);
}
