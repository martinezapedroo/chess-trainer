import { Chess } from '../../chess/chess.js';
import { PIECES_WITH_ARTICLE, PIECE_NAMES, PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { moveToUci, tryPlay } from '../../shared/position.js';
import { relativeRank, squareCoordinates } from '../../shared/squares.js';
import { followLine } from './engine-line.js';
import { attackersOf, exchangeGain, materialBalance, pieceMapOf, squaresOf } from './piece-map.js';
import { describeGain, findMotif } from './tactical-motifs.js';

const MIN_MATERIAL = 2;
const MAX_REASONS = 3;
const ENOUGH_REASONS = 2;
const EQUAL_TRADE_NAMES = { p: 'peões', n: 'os cavalos', b: 'os bispos', r: 'as torres', q: 'as damas' };

/** Cada função descreve uma qualidade do lance, com uma frase cujo sujeito é o próprio lance, ou devolve null. */
const TACTICAL_REASONS = [
  describeMatingSequence, describePromotion, describeCapture, describeMotif, describeRescue,
  describeThreat, describeCheck, describeCastling,
];
/** Só interessam quando as de cima dizem pouco. */
const QUIET_REASONS = [describeDevelopment, describeOpenFile, describePawnAdvance];

/**
 * Por que este lance é bom? line: lances em SAN, a começar por ele.
 * Só diz o que dá para conferir no tabuleiro; lista vazia quando não há nada concreto.
 */
export function explainMove(fen, line) {
  const situation = buildSituation(fen, line);
  if (situation.game.isCheckmate()) return ['dá xeque-mate'];
  const applyAll = describers => describers.map(describe => describe(situation)).filter(Boolean);
  const reasons = applyAll(TACTICAL_REASONS);
  if (reasons.length < ENOUGH_REASONS && !situation.move.captured) reasons.push(...applyAll(QUIET_REASONS));
  const winningSequence = describeWinningSequence(situation);
  if (winningSequence) reasons.push(winningSequence);
  return reasons.slice(0, MAX_REASONS);
}

function buildSituation(fen, line) {
  const game = new Chess(fen);
  const color = game.turn();
  const opponent = opponentOf(color);
  const before = pieceMapOf(game);
  const { uciLine, finalGame } = playWhileValid(fen, line);
  const { captures, balance } = followLine(fen, uciLine, uciLine.length, color);
  const move = game.move(line[0]);
  const after = pieceMapOf(game);
  return {
    game, color, opponent, move, before, after, captures, finalGame,
    validLine: line.slice(0, uciLine.length),
    lineGain: balance - materialBalance(before, color),
    captureGain: move.captured ? PIECE_VALUES[move.captured] - exchangeGain(after, move.to, opponent) : 0,
    motif: uciLine.length > 1 ? findMotif(fen, uciLine[0], captures) : null,
  };
}

function playWhileValid(fen, line) {
  const finalGame = new Chess(fen);
  const uciLine = [];
  for (const san of line) {
    const move = tryPlay(finalGame, san);
    if (!move) break;
    uciLine.push(moveToUci(move));
  }
  return { uciLine, finalGame };
}

const isFeminine = type => PIECES_WITH_ARTICLE[type].startsWith('a');
const attackedForm = type => (isFeminine(type) ? 'atacada' : 'atacado');
const pieceAt = (pieces, square) => `${PIECES_WITH_ARTICLE[pieces[square].type]} de ${square}`;
const isPieceOfValue = ({ type }) => type !== 'p' && type !== 'k';
const byValue = pieces => (a, b) => PIECE_VALUES[pieces[b].type] - PIECE_VALUES[pieces[a].type];

function describeMatingSequence({ finalGame, opponent, validLine }) {
  return finalGame.isCheckmate() && finalGame.turn() === opponent
    ? `começa uma sequência que termina em mate (${validLine.join(' ')})` : null;
}

function describePromotion({ move }) {
  return move.promotion ? `promove o peão a ${PIECE_NAMES[move.promotion].toLowerCase()}` : null;
}

function describeCapture({ move, after, opponent, captures, captureGain, validLine }) {
  const { captured, piece, from, to } = move;
  if (!captured) return null;
  const capturedSquare = move.isEnPassant() ? to[0] + from[1] : to;
  const target = `${PIECES_WITH_ARTICLE[captured]} de ${capturedSquare}`;
  if (!attackersOf(after, to, opponent).length) {
    return `captura ${target} de graça: ${isFeminine(captured) ? 'ela' : 'ele'} estava sem defesa`;
  }
  if (captureGain >= (captured === 'p' ? 1 : MIN_MATERIAL)) return `captura ${target} e sai ganhando material mesmo que ele recapture`;
  const isRecaptured = validLine.length > 1 && captures[1]?.index === 1 && captures[1].square === to;
  if (!isRecaptured) return `captura ${target}`;
  const trade = captured === piece ? EQUAL_TRADE_NAMES[piece] : `${PIECES_WITH_ARTICLE[piece]} pel${PIECES_WITH_ARTICLE[captured]}`;
  return `troca ${trade} em ${to}`;
}

function describeMotif({ motif }) {
  return motif && motif.text;
}

/** Peça minha que estava caindo e deixou de cair. */
function describeRescue({ move, before, after, color, opponent }) {
  const isLost = (pieces, square) => exchangeGain(pieces, square, opponent) >= MIN_MATERIAL;
  const isSafeNow = square => (square === move.from
    ? !isLost(after, move.to)
    : after[square]?.color === color && !isLost(after, square));
  const [rescued] = squaresOf(before, color)
    .filter(square => isPieceOfValue(before[square]) && isLost(before, square) && isSafeNow(square))
    .sort(byValue(before));
  if (!rescued) return null;
  const { type } = before[rescued];
  return rescued === move.from
    ? `tira ${pieceAt(before, rescued)}, onde estava ${attackedForm(type)}`
    : `protege ${pieceAt(before, rescued)}, que estava ${attackedForm(type)}`;
}

/** Peça dele que passa a poder ser capturada com lucro na minha próxima vez. */
function describeThreat({ motif, game, color, opponent, before, after }) {
  if (motif || game.inCheck()) return null;
  const nextMoves = movesIfPassed(game, color);
  const isProfitable = (pieces, square) => exchangeGain(pieces, square, color) >= MIN_MATERIAL;
  const [target] = squaresOf(after, opponent)
    .filter(square => isPieceOfValue(after[square]) && isProfitable(after, square)
      && !isProfitable(before, square) && nextMoves.some(move => move.to === square))
    .sort(byValue(after));
  return target ? `passa a ameaçar ${pieceAt(after, target)}` : null;
}

/** Lances que eu teria se o adversário passasse a vez. */
function movesIfPassed(game, color) {
  const fields = game.fen().split(' ');
  fields[1] = color;
  fields[3] = '-';
  try {
    return new Chess(fields.join(' ')).moves({ verbose: true });
  } catch (error) {
    return []; // o rei dele ficaria em xeque: a posição não existe
  }
}

function describeCheck({ motif, game, move }) {
  return !motif && game.inCheck() && !move.captured ? 'dá xeque e obriga o adversário a responder a ele' : null;
}

function describeCastling({ move }) {
  return move.san.startsWith('O-O') ? 'leva o rei para um lugar mais seguro e traz a torre para o jogo' : null;
}

function describeDevelopment({ move: { piece, from, to }, color }) {
  const isOnFirstRank = square => relativeRank(Number(square[1]), color) === 1;
  return 'nb'.includes(piece) && isOnFirstRank(from) && !isOnFirstRank(to) ? `põe ${PIECES_WITH_ARTICLE[piece]} em jogo` : null;
}

const pawnSquares = pieces => Object.keys(pieces).filter(square => pieces[square].type === 'p');

function describeOpenFile({ move: { piece, from, to }, after }) {
  const isOpen = !pawnSquares(after).some(square => square[0] === to[0]);
  return piece === 'r' && isOpen && from[0] !== to[0] ? `coloca a torre na coluna ${to[0]}, que está aberta` : null;
}

function describePawnAdvance({ move: { piece, to }, after, color, opponent }) {
  if (piece !== 'p') return null;
  const [fileIndex, rank] = squareCoordinates(to);
  const canStopIt = square => {
    const [otherFile, otherRank] = squareCoordinates(square);
    return Math.abs(otherFile - fileIndex) <= 1 && relativeRank(otherRank, color) > relativeRank(rank, color);
  };
  if (!pawnSquares(after).some(square => after[square].color === opponent && canStopIt(square))) {
    return 'avança um peão passado, que nenhum peão dele pode parar';
  }
  return /^[de][45]$/.test(to) ? 'ganha espaço no centro' : null;
}

function describeWinningSequence({ lineGain, motif, move, captureGain, finalGame, captures, color }) {
  const isAlreadySaid = motif || (move.captured && captureGain >= MIN_MATERIAL) || finalGame.isCheckmate();
  return lineGain >= MIN_MATERIAL && !isAlreadySaid
    ? `começa uma sequência que ganha ${describeGain(lineGain, captures, color)}` : null;
}
