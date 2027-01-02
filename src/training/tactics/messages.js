import { Chess } from '../../chess/chess.js';
import { SHORT_MATE_LABELS, formatEvaluation } from '../../shared/evaluation.js';
import { figurineTextWithPromotions } from '../../shared/notation.js';
import { moveToUci } from '../../shared/position.js';
import { DECISIONS } from './themes.js';

/** Respostas ao lance do usuário: { kind, html }. */

const YOUR_PIECES = { p: 'seu peão', n: 'seu cavalo', b: 'seu bispo', r: 'sua torre', q: 'sua dama' };

export const richText = figurineTextWithPromotions;
export const evaluationText = centipawns => formatEvaluation(centipawns, SHORT_MATE_LABELS);
const bold = san => `<b>${richText(san)}</b>`;

export const solutionMessage = san => ({ kind: 'info', html: `A solução era ${bold(san)}.` });

export const successMessage = (san, isBest, bestSan) => ({
  kind: 'ok',
  html: `✓ ${bold(san)}: ${isBest ? 'o melhor lance.' : `também é bom. O preferido do Stockfish é ${bold(bestSan)}.`}`,
});

export function mistakeMessage({ san, decision, isDecisionRight, tookWithPiece, explanation }) {
  const { infinitive, past } = DECISIONS[decision];
  if (isDecisionRight && !tookWithPiece) {
    return { kind: 'warn', html: `<b>Decisão certa</b> (${infinitive}), mas ${bold(san)} não é o lance. ${explanation} Procure outro.` };
  }
  return { kind: 'bad', html: `✗ ${bold(san)}: você ${tookWithPiece ? 'capturou com uma peça' : past}. ${explanation} Tente de novo.` };
}

/** Por que o lance não serve: o texto do exercício ou, sem ele, a resposta do adversário e a queda na avaliação. */
export function explainMistake(puzzle, move, reply) {
  const plannedLine = Object.values(puzzle.lines).find(line => line.uci === moveToUci(move));
  if (plannedLine) return richText(plannedLine.why);
  const before = evaluationText(Math.max(...Object.values(puzzle.evals)));
  const after = evaluationText(puzzle.evals[moveToUci(move)]);
  return `${reply ? `${reply.text} ` : ''}A avaliação cai de ${before} para ${after}.`;
}

/** O que o adversário faz depois de um lance errado: { from, to, text }, ou null se o exercício não disser. */
export function punishingReply(puzzle, move, fenAfterMove) {
  const san = puzzle.replies?.[moveToUci(move)];
  if (!san) return null;
  const game = new Chess(fenAfterMove);
  const reply = game.move(san);
  const check = game.isCheckmate() ? ', mate' : game.isCheck() ? ', com xeque' : '';
  return { from: reply.from, to: reply.to, text: replyText(reply, move, check) };
}

function replyText(reply, move, check) {
  if (!reply.captured) return `Ele responde ${bold(reply.san)}${check}.`;
  const captured = YOUR_PIECES[reply.captured];
  return reply.to === move.to
    ? `Ele captura ${captured}: ${bold(reply.san)}${check}.`
    : `Ele responde ${bold(reply.san)} e captura ${captured}${check}.`;
}
