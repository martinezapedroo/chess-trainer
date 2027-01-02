import { Chess } from '../../chess/chess.js';
import { PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { squareCoordinates } from '../../shared/squares.js';

const ENDGAME_VALUE_WITHOUT_QUEENS = 13;
const ENDGAME_TOTAL_VALUE = 14;
const KING_ATTACKER_VALUE = 0.5; // o rei também captura, mas vale zero na tabela
const FORK_KING_VALUE = 10;

export const piecesOn = game => game.board().flat().filter(Boolean);

export const findKing = (game, color) =>
  piecesOn(game).find(piece => piece.type === 'k' && piece.color === color)?.square ?? null;

export const pawnsOf = (game, color) => piecesOn(game)
  .filter(piece => piece.type === 'p' && piece.color === color)
  .map(({ square }) => {
    const [fileIndex, rank] = squareCoordinates(square);
    return { square, fileIndex, rank };
  });

export const materialOf = (game, color) =>
  piecesOn(game).filter(piece => piece.color === color).reduce((sum, piece) => sum + PIECE_VALUES[piece.type], 0);

export const hasQueens = game => piecesOn(game).some(piece => piece.type === 'q');

export function isEndgame(game) {
  const valueOf = color => piecesOn(game)
    .filter(piece => piece.color === color && piece.type !== 'p')
    .reduce((sum, piece) => sum + PIECE_VALUES[piece.type], 0);
  const white = valueOf('w');
  const black = valueOf('b');
  const isLightWithoutQueens = !hasQueens(game) && Math.max(white, black) <= ENDGAME_VALUE_WITHOUT_QUEENS;
  return isLightWithoutQueens || white + black <= ENDGAME_TOTAL_VALUE;
}

export const FileKind = Object.freeze({ OPEN: 'open', SEMI_OPEN: 'semi', CLOSED: 'closed' });

export function fileKind(game, fileIndex, color) {
  const hasPawn = side => pawnsOf(game, side).some(pawn => pawn.fileIndex === fileIndex);
  if (hasPawn(color)) return FileKind.CLOSED;
  return hasPawn(opponentOf(color)) ? FileKind.SEMI_OPEN : FileKind.OPEN;
}

export function isPassedPawn(game, square, color) {
  const [fileIndex, rank] = squareCoordinates(square);
  return !pawnsOf(game, opponentOf(color)).some(pawn =>
    Math.abs(pawn.fileIndex - fileIndex) <= 1 && (color === 'w' ? pawn.rank > rank : pawn.rank < rank));
}

/** Peças atacadas que estão sem defesa ou que valem mais do que quem as ataca. */
export function hangingPieces(game, color) {
  return piecesOn(game).filter(({ type, color: owner, square }) => {
    if (owner !== color || type === 'k') return false;
    const attackers = game.attackers(square, opponentOf(color));
    if (!attackers.length) return false;
    const cheapestAttacker = Math.min(...attackers.map(each => PIECE_VALUES[game.get(each).type] || KING_ATTACKER_VALUE));
    return !game.attackers(square, color).length || cheapestAttacker < PIECE_VALUES[type];
  });
}

/** A mesma posição com a vez de outro lado, ou null se ela não for válida. */
export function withTurn(game, color) {
  if (game.turn() === color) return new Chess(game.fen());
  if (game.inCheck()) return null;
  const fields = game.fen().split(' ');
  fields[1] = color;
  fields[3] = '-';
  try {
    return new Chess(fields.join(' '));
  } catch (error) {
    return null;
  }
}

/** Ganho aproximado de um lance, já descontada uma recaptura simples. */
export function materialGain(game, move) {
  let gain = move.captured ? PIECE_VALUES[move.captured] : 0;
  if (move.promotion) gain += PIECE_VALUES[move.promotion] - 1;
  game.move(move);
  const canBeRecaptured = game.attackers(move.to, opponentOf(move.color)).length > 0;
  game.undo();
  return canBeRecaptured ? gain - PIECE_VALUES[move.promotion || move.piece] : gain;
}

/** Peças que valem a pena atacar a partir da casa de chegada do lance, com o lance já jogado. */
export function valuableTargets(gameAfterMove, move) {
  const opponent = opponentOf(move.color);
  return piecesOn(gameAfterMove).filter(({ type, color, square }) => {
    if (color === move.color || !gameAfterMove.attackers(square, move.color).includes(move.to)) return false;
    const isDefended = gameAfterMove.attackers(square, opponent).length > 0;
    return type === 'k' || PIECE_VALUES[type] > PIECE_VALUES[move.piece] || (!isDefended && type !== 'p');
  });
}

export const targetValue = piece => PIECE_VALUES[piece.type] || FORK_KING_VALUE;

export const isMate = move => move.san.endsWith('#');
