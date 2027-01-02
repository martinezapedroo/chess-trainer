import { Chess } from '../../chess/chess.js';
import { fromPerspective, scoreToCentipawns, winChance } from '../../shared/evaluation.js';
import { PIECES_WITH_ARTICLE, PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { moveToUci } from '../../shared/position.js';
import { capitalize } from '../../shared/text.js';
import { BACK_RANK_MATE, MISSED_MATE, MistakeCategory } from '../categories.js';
import { followLine } from './engine-line.js';
import { afterMove, attackedSquares, attackersOf, exchangeGain, materialBalance, pieceMapOf } from './piece-map.js';
import { describeGain, findMotif, isBackRankMate } from './tactical-motifs.js';

export const MIN_LOSS = 9;             // em pontos percentuais de chance de pontuar
export const QUICK_MATE_MOVES = 2;
const MIN_EXPLAINABLE_LOSS = 12;
const MISSED_MATE_LOSS = 8;
const MAX_ALLOWED_MATE = 4;
const MIN_MATERIAL = 2;
const BIG_LOSS = 20;
const SHOWN_PLIES = 5;
const OWN_LINE_PLIES = 6;
const REPLY_LINE_PLIES = 5;

/**
 * Cada regra explica um tipo de erro ou devolve null; vale a primeira que responder.
 * Só dão nome a um erro que pode ser comprovado no tabuleiro; o resto fica como "difícil".
 */
const RULES = [
  explainAllowedMate,
  explainMissedMate,
  explainSmallLoss,
  explainHangingPiece,
  explainFreeCapture,
  explainAllowedTactic,
  explainMissedTactic,
];

const hard = () => ({ category: MistakeCategory.HARD, text: '' });

/** Lances até o mate; positivo quando quem dá mate é a cor pedida, null quando não há mate. */
export const mateFor = ({ mate }, color) => (mate == null ? null : fromPerspective(mate, color));

/**
 * bestLine e replyLine são linhas do motor antes e depois do lance; replyLine é null quando a partida acabou.
 * Devolve o erro no formato gravado, ou null se o lance não foi tão ruim assim:
 * { san, best, bu: melhor lance em UCI, loss, b: avaliação antes, a: avaliação depois,
 *   line: continuação do melhor lance, rep: resposta do adversário, cat, txt, sub }
 */
export function explainMistake({ fenBefore, fenAfter, move, bestLine, replyLine, color, finalCentipawns }) {
  const before = fromPerspective(scoreToCentipawns(bestLine), color);
  const after = replyLine ? fromPerspective(scoreToCentipawns(replyLine), color) : finalCentipawns;
  const loss = winChance(before) - winChance(after);
  const isQuickMateMissed = missedQuickMate(mateFor(bestLine, color), replyLine && mateFor(replyLine, color));
  const [bestUci] = bestLine.pv;
  if (bestUci === moveToUci(move) || (loss < MIN_LOSS && !isQuickMateMissed)) return null;

  const situation = buildSituation({ fenBefore, fenAfter, move, bestLine, replyLine, color, loss, isQuickMateMissed });
  const { category, text, detail, minimumLoss = 0 } = applyRules(situation);
  const sansOf = (fen, line) => followLine(fen, line.pv.slice(0, SHOWN_PLIES), SHOWN_PLIES, color).sans;
  return {
    san: move.san,
    best: situation.best,
    bu: bestUci,
    loss: Math.max(Math.round(loss), minimumLoss),
    b: Math.round(before),
    a: Math.round(after),
    line: sansOf(fenBefore, bestLine),
    rep: replyLine ? sansOf(fenAfter, replyLine) : [],
    cat: category,
    txt: text,
    ...(detail ? { sub: detail } : {}),
  };
}

const missedQuickMate = (mateBefore, mateAfter) => mateBefore > 0 && mateBefore <= QUICK_MATE_MOVES && !(mateAfter > 0);

function applyRules(situation) {
  for (const rule of RULES) {
    const explanation = rule(situation);
    if (explanation) return explanation;
  }
  return hard();
}

function buildSituation({ fenBefore, fenAfter, move, bestLine, replyLine, color, loss, isQuickMateMissed }) {
  const piecesBefore = pieceMapOf(new Chess(fenBefore));
  const balanceBefore = materialBalance(piecesBefore, color);
  const ownLine = followLine(fenBefore, bestLine.pv, OWN_LINE_PLIES, color);
  const punishment = replyLine ? followLine(fenAfter, replyLine.pv, REPLY_LINE_PLIES, color) : null;
  return {
    fenBefore, fenAfter, move, color, loss, isQuickMateMissed, bestLine, replyLine, piecesBefore, ownLine, punishment,
    opponent: opponentOf(color),
    piecesAfter: pieceMapOf(new Chess(fenAfter)),
    best: ownLine.sans[0],
    reply: punishment ? punishment.sans[0] : null,
    mateBefore: mateFor(bestLine, color),
    mateAfter: replyLine ? mateFor(replyLine, color) : null,
    gain: ownLine.balance - balanceBefore,                         // o que o melhor lance ganhava
    drop: punishment ? balanceBefore - punishment.balance : 0,     // o que o lance jogado perde
  };
}

const pieceAt = (pieces, square) => `${PIECES_WITH_ARTICLE[pieces[square].type]} de ${square}`;

// ---------- mates ----------

function explainAllowedMate({ mateBefore, mateAfter, reply, fenAfter, replyLine, color }) {
  const isAllowed = mateAfter !== null && mateAfter < 0 && mateAfter >= -MAX_ALLOWED_MATE && !(mateBefore < 0);
  if (!isAllowed) return null;
  const moves = -mateAfter;
  const isBackRank = isBackRankMate(followLine(fenAfter, replyLine.pv, 2 * moves - 1, color).game);
  return {
    category: MistakeCategory.MATE,
    text: `permitiu mate${moves === 1 ? ' imediato' : ` em ${moves}`} com ${reply}${isBackRank ? ', na última fileira: o rei não tinha casa de fuga' : ''}.`,
    detail: isBackRank ? BACK_RANK_MATE : '',
  };
}

function explainMissedMate({ isQuickMateMissed, mateBefore, best }) {
  if (!isQuickMateMissed) return null;
  return {
    category: MistakeCategory.MATE,
    text: `deixou passar um mate em ${mateBefore}${mateBefore === 1 ? '' : ' lances'} com ${best}.`,
    detail: MISSED_MATE,
    minimumLoss: MISSED_MATE_LOSS,
  };
}

function explainSmallLoss({ loss }) {
  return loss < MIN_EXPLAINABLE_LOSS ? hard() : null;
}

// ---------- peças sem defesa ----------

/** O adversário captura de graça. */
function explainHangingPiece(situation) {
  const { replyLine, piecesAfter, color, opponent, ownLine, drop, loss, reply } = situation;
  if (!replyLine) return null;
  const from = replyLine.pv[0].slice(0, 2);
  const square = replyLine.pv[0].slice(2, 4);
  const wouldFallAnyway = ownLine.captures.some(capture => capture.color === opponent && capture.square === square);
  const isExpensive = drop >= MIN_MATERIAL || (drop >= 1 && loss >= BIG_LOSS);
  if (wouldFallAnyway || piecesAfter[square]?.color !== color || !isExpensive) return null;
  const recapture = exchangeGain(afterMove(piecesAfter, from, square), square, color);
  if (PIECE_VALUES[piecesAfter[square].type] - recapture < MIN_MATERIAL) return null;
  const { reason, detail } = whyPieceHangs(situation, from, square);
  return {
    category: MistakeCategory.HANGING_PIECE,
    text: `deixou ${pieceAt(piecesAfter, square)} para ${reply}. ${reason}`,
    detail,
  };
}

function whyPieceHangs({ piecesBefore, piecesAfter, move, color, opponent }, attacker, square) {
  const lostPiece = pieceAt(piecesAfter, square);
  const movedPiece = PIECES_WITH_ARTICLE[move.piece];
  const wasHanging = piecesBefore[square]?.color === color && exchangeGain(piecesBefore, square, opponent) >= MIN_MATERIAL;
  if (move.to === square) {
    return { reason: `A casa ${square} estava atacada.`, detail: wasHanging ? 'antes' : 'casa' };
  }
  if (wasHanging) {
    return { reason: `${capitalize(lostPiece)} já estava ${lostPiece.startsWith('a') ? 'atacada' : 'atacado'} antes do seu lance.`, detail: 'antes' };
  }
  const openedLine = attackedSquares(piecesAfter, attacker).includes(square) && !attackedSquares(piecesBefore, attacker).includes(square);
  return {
    reason: openedLine
      ? `Ao sair de ${move.from}, ${movedPiece} abriu o caminho até ${lostPiece}.`
      : `${capitalize(movedPiece)} de ${move.from} era quem ajudava a defender ${lostPiece}.`,
    detail: 'abriu',
  };
}

const isMaterialMissed = ({ gain, drop }) => gain >= MIN_MATERIAL && gain + drop >= MIN_MATERIAL;

/** Material de graça que ficou no tabuleiro. */
function explainFreeCapture(situation) {
  const { bestLine, piecesBefore, opponent, best } = situation;
  const from = bestLine.pv[0].slice(0, 2);
  const square = bestLine.pv[0].slice(2, 4);
  if (piecesBefore[square]?.color !== opponent || !isMaterialMissed(situation)) return null;
  const afterCapture = afterMove(piecesBefore, from, square);
  if (PIECE_VALUES[piecesBefore[square].type] - exchangeGain(afterCapture, square, opponent) < MIN_MATERIAL) return null;
  const isUndefended = !attackersOf(afterCapture, square, opponent).length;
  return {
    category: MistakeCategory.FREE_CAPTURE,
    text: `deixou de ganhar ${pieceAt(piecesBefore, square)} com ${best}${isUndefended ? ': ninguém defendia essa peça' : ''}.`,
  };
}

// ---------- golpes ----------

function explainAllowedTactic(situation) {
  const { drop, gain, fenAfter, replyLine, punishment, reply, opponent } = situation;
  if (drop < MIN_MATERIAL || (isMaterialMissed(situation) && drop <= gain)) return null;
  const motif = findMotif(fenAfter, replyLine.pv[0], punishment.captures);
  return {
    category: MistakeCategory.TACTIC_ALLOWED,
    text: `permitiu ${reply}, que ganha ${describeGain(drop, punishment.captures, opponent)}${motifSentence(motif)}.`,
    detail: motif?.kind,
  };
}

function explainMissedTactic(situation) {
  const { gain, fenBefore, bestLine, ownLine, best, color } = situation;
  if (!isMaterialMissed(situation)) return null;
  const motif = findMotif(fenBefore, bestLine.pv[0], ownLine.captures);
  return {
    category: MistakeCategory.TACTIC_MISSED,
    text: `deixou passar ${best}, que ganhava ${describeGain(gain, ownLine.captures, color)}${motifSentence(motif)}.`,
    detail: motif?.kind,
  };
}

const motifSentence = motif => (motif ? `. ${capitalize(motif.text)}` : '');
