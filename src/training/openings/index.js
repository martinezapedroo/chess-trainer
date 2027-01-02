import { byId, scrollToBoardOnSmallScreen, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { ServiceName, provideService } from '../../shared/services.js';
import { Mode, onModeChange, setMode } from '../../shell/navigation.js';
import { enableTrainingControls } from '../../shell/training-controls.js';
import { STEP_BUTTONS, enableTrainingBoard, renderTrainingBoard } from './board.js';
import { renderCourse, renderCourseList } from './course-panels.js';
import { renderLine } from './line-panel.js';
import { renderResult, updateResultOverlay } from './result-panel.js';
import { View, canStep, connectSession, isInLine, leaveLine, learnLine, openCourse, reviewPly, session, stepTarget } from './session.js';

const RENDERERS = {
  [View.COURSES]: renderCourseList,
  [View.COURSE]: renderCourse,
  [View.SESSION]: renderLine,
  [View.DONE]: renderResult,
};
const panel = byId('tpanel');

export function startOpeningTraining() {
  connectSession({ changed: render, lineStarted: showBoard, lineLeft: showTrainedLine });
  onModeChange(Mode.OPENINGS, render);
  enableTrainingBoard(() => showPly(session.ply));
  enableTrainingControls(Mode.OPENINGS, { ...STEP_BUTTONS, flip: 'tflip', leave: 'tleave' }, { step, flip, leave: leaveLine });
  panel.addEventListener('click', ({ target }) => {
    const move = target.closest('.tm.done');
    if (move && !session.wrongSquare) showPly(Number(move.dataset.ply));
  });
  provideService(ServiceName.OPENINGS, {
    openCourse(course) {
      openCourse(course);
      setMode(Mode.OPENINGS);
      scrollToTopOnSmallScreen();
    },
    learnLine(course, lineIndex) {
      setMode(Mode.OPENINGS);
      openCourse(course);
      learnLine(lineIndex);
    },
  });
}

function render() {
  renderTrainingBoard();
  updateResultOverlay();
  byId('trainer').classList.toggle('tlist', !isInLine());
  byId('tleave').hidden = !isInLine();
  RENDERERS[session.view](panel);
}

const showBoard = () => scrollToBoardOnSmallScreen(byId('tstatus'));

/** Volta para a linha que estava sendo treinada na lista. */
function showTrainedLine() {
  const button = panel.querySelector(`[data-learn="${session.lineIndex}"]`);
  const { top, bottom } = button.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) button.closest('li').scrollIntoView({ block: 'center' });
}

const step = direction => { if (canStep(direction)) showPly(stepTarget(direction)); };

function showPly(ply) {
  reviewPly(ply);
  updateResultOverlay();
  renderTrainingBoard();
  panel.querySelectorAll('.tm.done').forEach(move => move.classList.toggle('cur', Number(move.dataset.ply) === ply));
}

function flip() {
  session.isFlipped = !session.isFlipped;
  renderTrainingBoard();
}
