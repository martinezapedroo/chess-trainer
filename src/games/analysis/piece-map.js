import { PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { pawnDirection, squareCoordinates, squareName } from '../../shared/squares.js';

/**
 * Mapa de peças { casa: { type, color } }. Diferente de uma partida, aceita tirar e pôr peças
 * livremente, o que permite simular trocas e ver o que há atrás de uma peça.
 */

const KING_TRADE_VALUE = 99;
const BISHOP_DIRECTIONS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL_DIRECTIONS = [...BISHOP_DIRECTIONS, ...ROOK_DIRECTIONS];
const KNIGHT_JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

const SLIDING_DIRECTIONS = { b: BISHOP_DIRECTIONS, r: ROOK_DIRECTIONS, q: ALL_DIRECTIONS };
const SINGLE_STEPS = {
  n: () => KNIGHT_JUMPS,
  k: () => ALL_DIRECTIONS,
  p: color => [[1, pawnDirection(color)], [-1, pawnDirection(color)]],
};

export const pieceMapOf = game =>
  Object.fromEntries(game.board().flat().filter(Boolean).map(({ square, type, color }) => [square, { type, color }]));

export const isSlider = type => type in SLIDING_DIRECTIONS;

export function attackedSquares(pieces, square) {
  const { type, color } = pieces[square];
  const [fileIndex, rank] = squareCoordinates(square);
  const at = ([files, ranks], distance = 1) => squareOnBoard(fileIndex + files * distance, rank + ranks * distance);
  if (!isSlider(type)) return SINGLE_STEPS[type](color).map(step => at(step)).filter(Boolean);
  return SLIDING_DIRECTIONS[type].flatMap(direction => slide(pieces, distance => at(direction, distance)));
}

const squareOnBoard = (fileIndex, rank) =>
  (fileIndex >= 0 && fileIndex <= 7 && rank >= 1 && rank <= 8 ? squareName(fileIndex, rank) : null);

function slide(pieces, squareAt) {
  const reached = [];
  for (let distance = 1; squareAt(distance); distance++) {
    const square = squareAt(distance);
    reached.push(square);
    if (pieces[square]) break;
  }
  return reached;
}

export const squaresOf = (pieces, color) => Object.keys(pieces).filter(square => pieces[square].color === color);

export const attackersOf = (pieces, square, color) =>
  squaresOf(pieces, color).filter(each => each !== square && attackedSquares(pieces, each).includes(square));

export function afterMove(pieces, from, to) {
  const next = { ...pieces, [to]: pieces[from] };
  delete next[from];
  return next;
}

export function withoutPiece(pieces, square) {
  const next = { ...pieces };
  delete next[square];
  return next;
}

const tradeValue = type => (type === 'k' ? KING_TRADE_VALUE : PIECE_VALUES[type]);

/** Quanto um lado ganha, em peões, ao capturar na casa, se os dois trocarem da melhor forma. */
export function exchangeGain(pieces, square, color) {
  const target = pieces[square];
  if (!target) return 0;
  const [cheapest] = attackersOf(pieces, square, color)
    .sort((a, b) => tradeValue(pieces[a].type) - tradeValue(pieces[b].type));
  if (!cheapest) return 0;
  const next = afterMove(pieces, cheapest, square);
  const isIllegalForKing = pieces[cheapest].type === 'k' && attackersOf(next, square, opponentOf(color)).length > 0;
  if (isIllegalForKing) return 0;
  return Math.max(0, tradeValue(target.type) - exchangeGain(next, square, opponentOf(color)));
}

export const materialBalance = (pieces, color) => Object.values(pieces)
  .reduce((balance, piece) => balance + (piece.color === color ? 1 : -1) * PIECE_VALUES[piece.type], 0);
