import { byId, scrollToBoardOnSmallScreen, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { Mode, onModeChange } from '../../shell/navigation.js';
import { enableTrainingControls } from '../../shell/training-controls.js';
import { STEP_BUTTONS, enableTacticsBoard, renderTacticsBoard } from './board.js';
import { renderHome, renderThemes } from './home-panels.js';
import { renderPuzzle } from './puzzle-panel.js';
import { View, connectSession, leavePuzzle, session, step } from './session.js';

const RENDERERS = { [View.THEMES]: renderThemes, [View.HOME]: renderHome, [View.PUZZLE]: renderPuzzle };
const isInPuzzle = () => session.view === View.PUZZLE;

export function startTacticsTraining() {
  connectSession({
    changed: render,
    puzzleStarted: () => scrollToBoardOnSmallScreen(byId('pstatus')),
    puzzleLeft: scrollToTopOnSmallScreen,
  });
  onModeChange(Mode.TACTICS, render);
  enableTacticsBoard();
  enableTrainingControls(Mode.TACTICS, { ...STEP_BUTTONS, flip: 'pflip', leave: 'pleave' }, { step, flip, leave: leavePuzzle, isEnabled: isInPuzzle });
}

function render() {
  renderTacticsBoard();
  byId('tactics').classList.toggle('tlist', !isInPuzzle());
  byId('pleave').hidden = !isInPuzzle();
  RENDERERS[session.view](byId('ppanel'));
}

function flip() {
  session.isFlipped = !session.isFlipped;
  renderTacticsBoard();
}
