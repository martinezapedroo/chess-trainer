import { byId, scrollToBoard, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { ServiceName, provideService } from '../../shared/services.js';
import { Mode, onModeChange, setMode } from '../../shell/navigation.js';
import { enableTrainingControls } from '../../shell/training-controls.js';
import { STEP_BUTTONS, enableMiddlegameBoard, renderMiddlegameBoard } from './board.js';
import { isPlanning, renderExercise } from './exercise-panel.js';
import { renderHome, renderList } from './home-panels.js';
import { View, connectSession, leaveExercise, loadOnce, openFromCourse, openHome, session, step } from './session.js';

const RENDERERS = { [View.HOME]: renderHome, [View.LIST]: renderList, [View.EXERCISE]: renderExercise };
const isInExercise = () => session.view === View.EXERCISE;

export function startMiddlegameTraining() {
  const showBoard = () => scrollToBoard(byId('mstatus'));
  connectSession({ changed: render, exerciseStarted: showBoard, planChosen: showBoard, exerciseLeft: scrollToTopOnSmallScreen });
  onModeChange(Mode.MIDDLEGAME, openHome);
  enableMiddlegameBoard();
  enableTrainingControls(Mode.MIDDLEGAME, { ...STEP_BUTTONS, flip: 'mflip', leave: 'mleave' }, { step, flip, leave: leaveExercise, isEnabled: isInExercise });
  provideService(ServiceName.MIDDLEGAME, { findExercise, openExercise });
}

/** Exercício que começa no fim de uma linha de abertura, ou null. */
async function findExercise(courseId, lineId) {
  await loadOnce();
  return session.exercises?.find(({ c, l }) => c === courseId && l === lineId) ?? null;
}

function openExercise(exercise) {
  setMode(Mode.MIDDLEGAME);
  openFromCourse(exercise);
}

function render() {
  const section = byId('middle');
  renderMiddlegameBoard();
  section.classList.toggle('tlist', !isInExercise());
  section.classList.toggle('mplanning', isPlanning());
  byId('mleave').hidden = !isInExercise();
  RENDERERS[session.view](byId('mpanel'));
}

function flip() {
  session.isFlipped = !session.isFlipped;
  renderMiddlegameBoard();
}
