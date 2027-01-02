import { gameFromSans, tryPlay } from '../shared/position.js';
import { showToast } from '../shared/toast.js';
import { startAnalysis } from './engine/live-analysis.js';
import { gradeCurrentMoveSoon, gradePly } from './grading.js';
import { openingBook } from './openings/current-opening.js';
import { cancelOpponentMove, scheduleOpponentMove } from './opponent.js';
import { isSecretGame, state } from './state.js';
import { refresh, view } from './view.js';

/** Refaz a posição exibida a partir da lista de lances. */
export function rebuildPosition() {
  state.game = gameFromSans(state.line.slice(0, state.ply), state.startFen);
  state.lastMove = state.game.history({ verbose: true }).pop() || null;
  state.selected = null;
  state.hoveredMove = null;
}

export function goToPly(ply) {
  cancelOpponentMove();
  state.ply = Math.max(0, Math.min(state.line.length, ply));
  rebuildPosition();
  state.isHintRevealed = false;
  refresh();
  startAnalysis();
  gradeCurrentMoveSoon();
}

/** Joga o lance na posição exibida; os lances que estavam à frente são descartados. */
export function playMove(moveInput) {
  const fenBefore = state.game.fen();
  const move = tryPlay(state.game, moveInput);
  if (!move) return;
  recordMove(move);
  warnWhenLeavingTheory(fenBefore, move);
  refresh();
  startAnalysis();
  gradePly(state.ply, { isLive: true });
  letOpponentPlay();
  if (state.bot && state.bot.over) {
    view.botBar();
    view.botGameOver();
  }
}

export const letOpponentPlay = () => scheduleOpponentMove(playMove);

function recordMove(move) {
  state.line = [...state.line.slice(0, state.ply), move.san];
  Object.keys(state.annotations)
    .filter(ply => Number(ply) > state.ply)
    .forEach(ply => { delete state.annotations[ply]; });
  state.ply = state.line.length;
  state.lastMove = move;
  state.selected = null;
  state.hoveredMove = null;
  state.isHintRevealed = false;
  if (state.bot) state.bot.over = state.game.isGameOver();
}

function warnWhenLeavingTheory(fenBefore, move) {
  const leftTheory = openingBook.isKnown(fenBefore) && !openingBook.isKnown(state.game.fen());
  if (!leftTheory) return;
  if (move.color === state.myColor) {
    showToast('Você saiu da teoria. A partir daqui, guie-se pelos planos da posição.');
  } else if (isSecretGame()) {
    showToast('O oponente saiu da teoria.');
  } else {
    showToast('O oponente saiu da teoria! Procure ameaças e capturas: lances fora do livro muitas vezes têm falhas.');
  }
}
