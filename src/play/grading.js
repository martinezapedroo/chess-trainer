import { areMoveGradesVisible } from '../appearance/move-grades.js';
import { plainFigurineMove } from '../shared/notation.js';
import { gameFromSans, moveFromUci, moveToUci } from '../shared/position.js';
import { showToast } from '../shared/toast.js';
import { evaluatePosition, helperEngine } from './engine/engines.js';
import { analysis } from './engine/live-analysis.js';
import { GRADES, gradeMove, isMistake } from './move-grading.js';
import { openingBook } from './openings/current-opening.js';
import { annotationOf, isSecretGame, state } from './state.js';
import { view } from './view.js';

const GRADING_DEPTH = 12;
const NAVIGATION_DELAY_MS = 200;
let timer = null;

/** Ao andar por uma partida ainda não analisada, avalia o lance que está na tela. */
export function gradeCurrentMoveSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (state.ply && !annotationOf(state.ply) && areMoveGradesVisible()) gradePly(state.ply);
  }, NAVIGATION_DELAY_MS);
}

/** Dá a nota do lance de número ply (1 = primeiro). isLive: acabou de ser jogado, então também avisa. */
export async function gradePly(ply, { isLive = false } = {}) {
  const san = state.line[ply - 1];
  if (!analysis.isOn || !san) return;
  const { fenBefore, fenAfter, move, isStillInGame } = describePly(ply, san);
  // a teoria também tem erros famosos (1. f3 e5 2. g4): o motor ainda confere se o lance é uma capivarada
  const isBookMove = openingBook.hasMove(fenBefore, san);
  if (isBookMove) annotate(ply, { k: 'book', loss: 0, acc: 100, san, fenBefore });
  if (!helperEngine.ready) return;

  const before = await evaluatePosition(fenBefore, GRADING_DEPTH);
  const after = await evaluatePosition(fenAfter, GRADING_DEPTH);
  if (!before || !after || !isStillInGame()) return;
  const grade = gradeMove({ before: before.score, after: after.score, color: move.color, playedUci: moveToUci(move), bestUci: before.best });
  if (isBookMove && grade.k !== 'blund') return;
  const best = moveFromUci(fenBefore, before.best)?.san ?? null;
  annotate(ply, { ...grade, san, color: move.color, fenBefore, best, bestUci: before.best });
  if (isLive && ply === state.line.length) announceGrade(state.annotations[ply], ply);
}

function describePly(ply, san) {
  const { startFen } = state;
  const previousMoves = state.line.slice(0, ply - 1);
  const game = gameFromSans(previousMoves, startFen);
  const fenBefore = game.fen();
  const move = game.move(san);
  const isStillInGame = () => state.startFen === startFen && state.line[ply - 1] === san
    && previousMoves.every((previous, index) => state.line[index] === previous);
  return { fenBefore, fenAfter: game.fen(), move, isStillInGame };
}

function annotate(ply, annotation) {
  state.annotations[ply] = annotation;
  view.grades();
}

function announceGrade({ k: gradeId, color, san, best }, ply) {
  const isGameDecided = state.bot && state.bot.over; // o aviso do resultado não pode ser coberto
  if (isSecretGame() || isGameDecided) return;
  if (color === state.myColor) announceMyMove(gradeId, san, best, ply);
  else if (gradeId === 'mist' || gradeId === 'blund') {
    const mistake = gradeId === 'blund' ? 'uma capivarada' : 'um erro';
    showToast(`O oponente cometeu ${mistake} (${plainFigurineMove(san)}). Existe um lance forte para você: procure!`, { kind: 'chance' });
  }
}

function announceMyMove(gradeId, san, best, ply) {
  const { symbol, name } = GRADES[gradeId];
  if (isMistake(gradeId)) {
    showToast(`${symbol} ${name}: ${plainFigurineMove(san)}. Melhor era ${plainFigurineMove(best || '?')}.`, {
      kind: gradeId,
      action: { label: '↶ Desfazer', fn: () => view.undoMove(ply, san) },
    });
  } else if (gradeId === 'best') {
    showToast(`★ Melhor lance! ${plainFigurineMove(san)}`, { kind: 'best' });
  }
}
