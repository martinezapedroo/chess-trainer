import { Chess } from '../../chess/chess.js';
import { moveFromUci, tryPlay, uciToMoveInput } from '../../shared/position.js';
import { materialBalance, pieceMapOf } from './piece-map.js';

const MAX_EXTRA_PLIES = 4;

/**
 * Joga a linha do motor e mede o material no fim. Depois do limite, segue só enquanto houver captura,
 * para não parar no meio de uma troca.
 * Devolve { sans, captures: [{ square, color, type, index }], balance, game }.
 */
export function followLine(fen, uciLine, plies, color) {
  const game = new Chess(fen);
  const sans = [];
  const captures = [];
  for (const [index, uci] of uciLine.entries()) {
    const isExtra = index >= plies;
    if (isExtra && (index > plies + MAX_EXTRA_PLIES || !moveFromUci(game.fen(), uci)?.captured)) break;
    const move = tryPlay(game, uciToMoveInput(uci));
    if (!move) break;
    sans.push(move.san);
    if (move.captured) captures.push({ square: move.to, color: move.color, type: move.captured, index });
  }
  return { sans, captures, balance: materialBalance(pieceMapOf(game), color), game };
}
