import { isImportant } from './categories.js';
import { clearBoard, lastIndex, refresh, screen, scrollToBoard, scrollToList, showLine, View } from './screen.js';
import { cancelTraining, canStepInTraining, exercise, stepInTraining } from './training/sequence-training.js';
import { byLoss } from './topics.js';

export function openHome() {
  cancelTraining();
  clearBoard();
  Object.assign(screen, { view: View.HOME, game: null, notes: [] });
  refresh();
  scrollToList();
}

export function openOverview() {
  cancelTraining();
  clearBoard();
  Object.assign(screen, { view: View.OVERVIEW, game: null, reportOrigin: null });
  refresh();
  scrollToList();
}

/** Sem uma posição pedida, abre logo antes do erro mais caro. */
export function openReport(game, { ply = null, origin = null } = {}) {
  cancelTraining();
  const [worst] = game.r.errs.filter(isImportant).map(mistake => ({ mistake })).sort(byLoss);
  const defaultPly = worst ? worst.mistake.ply - 1 : game.sans.length;
  showLine(game.sans, ply ?? defaultPly);
  Object.assign(screen, { view: View.REPORT, game, reportOrigin: origin, isFlipped: game.color === 'b' });
  refresh();
  if (ply === null) scrollToList();
  else scrollToBoard();
}

/** Volta para a tela de onde o usuário veio. */
export function goBack() {
  const cameFrom = screen.view === View.TRAINING ? exercise.origin : screen.reportOrigin;
  if (screen.view === View.TRAINING && cameFrom === View.REPORT) {
    openReport(exercise.entry.game, { origin: screen.reportOrigin });
  } else if (screen.view !== View.OVERVIEW && cameFrom === View.OVERVIEW) {
    openOverview();
  } else {
    openHome();
  }
}

const STEPPERS = {
  [View.REPORT]: {
    canStep: direction => screen.shownIndex + direction >= 0 && screen.shownIndex + direction <= lastIndex(),
    step: direction => goToPly(screen.shownIndex + direction),
  },
  [View.TRAINING]: { canStep: canStepInTraining, step: stepInTraining },
};

export const canStep = direction => Boolean(STEPPERS[screen.view]?.canStep(direction));
export const step = direction => { if (canStep(direction)) STEPPERS[screen.view].step(direction); };

const listeners = { plyShown() {} };
export const connectNavigation = implementation => Object.assign(listeners, implementation);

/** Anda pela partida sem redesenhar o relatório. */
export function goToPly(ply) {
  screen.shownIndex = ply;
  listeners.plyShown();
}
