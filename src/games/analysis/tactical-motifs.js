import { Chess } from '../../chess/chess.js';
import { PIECES_WITH_ARTICLE, PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { uciToMoveInput } from '../../shared/position.js';
import { Motif } from '../categories.js';
import { attackedSquares, exchangeGain, isSlider, pieceMapOf, squaresOf, withoutPiece } from './piece-map.js';

const PIECES_IN_GENITIVE = { p: 'do peão', n: 'do cavalo', b: 'do bispo', r: 'da torre', q: 'da dama', k: 'do rei' };
const MIN_TARGET_GAIN = 2;

/** Novos golpes entram aqui; o primeiro que reconhecer o lance é o que vale. */
const DETECTORS = [findDiscoveredAttack, findFork, findPinOrSkewer];

/**
 * Que golpe é esse lance? Devolve { kind, text } ou null.
 * Só responde se a linha do motor (captures) realmente ganha a peça visada.
 */
export function findMotif(fen, uci, captures) {
  const context = buildContext(fen, uci, captures);
  for (const detect of DETECTORS) {
    const motif = detect(context);
    if (motif) return motif;
  }
  return null;
}

function buildContext(fen, uci, captures) {
  const game = new Chess(fen);
  const color = game.turn();
  const before = pieceMapOf(game);
  const { from, to } = game.move(uciToMoveInput(uci));
  const after = pieceMapOf(game);
  const isEnemy = (pieces, square) => pieces[square]?.color === opponentOf(color);
  return {
    color, from, to, before, after, isEnemy,
    isCheck: game.inCheck(),
    hits: attackedSquares(after, to).filter(square => isEnemy(after, square)),
    isWon: square => captures.some(capture => capture.color === color && capture.square === square && capture.index > 0),
    isWorthAttacking: square => after[square].type === 'k' || exchangeGain(after, square, color) >= MIN_TARGET_GAIN,
  };
}

const nameAt = (pieces, square) => PIECES_WITH_ARTICLE[pieces[square].type];
const genitiveAt = (pieces, square) => PIECES_IN_GENITIVE[pieces[square].type];

/** Peça de trás que passou a atacar porque a da frente saiu. */
function findDiscoveredAttack({ color, from, to, before, after, isEnemy, isCheck, isWon, isWorthAttacking }) {
  for (const square of squaresOf(after, color)) {
    if (square === to || !before[square] || !isSlider(after[square].type)) continue;
    const attackedBefore = attackedSquares(before, square);
    const target = attackedSquares(after, square).find(each =>
      isEnemy(after, each) && !attackedBefore.includes(each) && isWorthAttacking(each)
      && (after[each].type === 'k' || isWon(each)));
    if (!target) continue;
    const alsoChecks = isCheck && after[target].type !== 'k' ? ', e ainda dá xeque' : '';
    return {
      kind: Motif.DISCOVERED,
      text: `é um ataque descoberto: ao sair de ${from}, ${nameAt(before, from)} abre o caminho ${genitiveAt(after, square)} até ${nameAt(after, target)} de ${target}${alsoChecks}`,
    };
  }
  return null;
}

function findFork({ to, after, hits, isWon, isWorthAttacking }) {
  const targets = hits.filter(isWorthAttacking);
  if (targets.length < 2 || !targets.some(isWon)) return null;
  const names = targets.slice(0, 2).map(square => `${nameAt(after, square)} de ${square}`).join(' e ');
  return { kind: Motif.FORK, text: `é um ataque duplo: ${nameAt(after, to)} ataca ${names} ao mesmo tempo` };
}

/** Duas peças em linha: se a de trás vale mais, é cravada; se a da frente precisa sair, é espeto. */
function findPinOrSkewer(context) {
  const { color, after, hits } = context;
  for (const front of hits.filter(square => after[square].type !== 'k')) {
    for (const slider of squaresOf(after, color)) {
      const motif = isSlider(after[slider].type) && describeAlignment(context, slider, front);
      if (motif) return motif;
    }
  }
  return null;
}

function describeAlignment({ to, after, isEnemy, isWon, isWorthAttacking }, slider, front) {
  const attacked = attackedSquares(after, slider);
  if (!attacked.includes(front)) return null;
  const withoutFront = withoutPiece(after, front);
  const behind = attackedSquares(withoutFront, slider).find(square => !attacked.includes(square) && isEnemy(withoutFront, square));
  if (!behind || (!isWon(front) && !isWon(behind))) return null;
  const isNewAttacker = slider === to;
  const frontName = `${nameAt(after, front)} de ${front}`;
  const behindName = `${nameAt(after, behind)} de ${behind}`;
  if (after[behind].type === 'k' || PIECE_VALUES[after[behind].type] > PIECE_VALUES[after[front].type]) {
    return {
      kind: Motif.PIN,
      text: isNewAttacker
        ? `crava ${frontName}: se ele sair, ${behindName} fica exposto`
        : `ataca mais uma vez ${frontName}, que está cravado na frente ${genitiveAt(after, behind)}`,
    };
  }
  if (isNewAttacker && isWorthAttacking(front) && PIECE_VALUES[after[behind].type] >= PIECE_VALUES.n) {
    return { kind: Motif.SKEWER, text: `é um espeto: ${frontName} precisa sair e deixa ${behindName} para trás` };
  }
  return null;
}

/** Mate de torre ou dama na última fileira, com o rei preso atrás dos próprios peões. */
export function isBackRankMate(game) {
  if (!game.isCheckmate()) return false;
  const pieces = pieceMapOf(game);
  const color = game.turn();
  const homeRank = color === 'w' ? '1' : '8';
  const king = squaresOf(pieces, color).find(square => pieces[square].type === 'k');
  return king[1] === homeRank && squaresOf(pieces, opponentOf(color)).some(square =>
    'rq'.includes(pieces[square].type) && square[1] === homeRank && attackedSquares(pieces, square).includes(king));
}

/** O que foi ganho, pelo saldo de material e pelas peças que realmente caíram. */
export function describeGain(pawns, captures, color) {
  const hasCaptured = type => captures.some(capture => capture.color === color && capture.type === type);
  if (pawns >= 8 && hasCaptured('q')) return 'a dama';
  if (pawns >= 5.5) return 'muito material';
  if (pawns >= 5 && hasCaptured('r')) return 'uma torre';
  return pawns >= 3 ? 'uma peça' : 'material';
}
