import { leaveBotGame } from './bot/bot-game.js';
import { cancelAllSearches } from './engine/engines.js';
import { analysis, startAnalysis } from './engine/live-analysis.js';
import { letOpponentPlay, rebuildPosition } from './game-session.js';
import { gradeCurrentMoveSoon } from './grading.js';
import { cancelOpponentMove } from './opponent.js';
import { state } from './state.js';
import { refresh, view } from './view.js';

export function startNewGame(color) {
  cancelOpponentMove();
  cancelAllSearches();
  setUpGame({ line: [], startFen: null });
  Object.assign(state, { myColor: color, isFlipped: color === 'b' });
  view.controls();
  refresh();
  startAnalysis();
  letOpponentPlay();
}

export function openLoadedGame({ line, startFen }) {
  setUpGame({ line, startFen });
  state.isHintRevealed = false;
  refresh();
  startAnalysis();
  gradeCurrentMoveSoon();
}

function setUpGame({ line, startFen }) {
  if (state.bot) leaveBotGame();
  analysis.current = null;
  Object.assign(state, { line, startFen, ply: line.length, annotations: {} });
  rebuildPosition();
}
