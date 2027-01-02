import { state } from '../state.js';
import { scoreMoves } from './move-scoring.js';

let cache = { fen: null, moves: [] };

/** Lances da posição atual avaliados pela heurística, calculados uma vez por posição. */
export function scoredMoves() {
  const fen = state.game.fen();
  if (cache.fen !== fen) cache = { fen, moves: state.game.isGameOver() ? [] : scoreMoves(state.game) };
  return cache.moves;
}

export const scoredMovesFrom = square => scoredMoves().filter(({ move }) => move.from === square);
