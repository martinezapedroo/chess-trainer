import { ServiceName, provideService } from '../shared/services.js';
import { renderAlerts } from './panels/alerts-panel.js';
import { renderEnginePanel } from './panels/engine-panel.js';
import { renderMoveList } from './panels/move-list.js';
import { renderOpeningPanel, renderStatus, showOpponentThinking } from './panels/position-panel.js';
import { areSuggestionsFollowingEngine, renderSuggestions } from './panels/suggestions-panel.js';
import { renderTabs } from './panels/tabs.js';
import { openBotDialog } from './bot/bot-dialog.js';
import { announceBotResult, renderBotBar } from './bot/bot-game.js';
import { enableControls, stepBack, syncControls } from './controls.js';
import { helperEngine, liveEngine } from './engine/engines.js';
import { EngineStatus, analysis, startAnalysis } from './engine/live-analysis.js';
import { goToPly, letOpponentPlay } from './game-session.js';
import { gradeCurrentMoveSoon } from './grading.js';
import { startNewGame } from './new-game.js';
import { currentOpening, loadOpeningBook, openingBook } from './openings/current-opening.js';
import { enablePlayBoard, renderGradeBadges, renderPlayArrows, renderPlayBoard } from './play-board.js';
import { restoreSavedGame, saveGame } from './saved-game.js';
import { BOT_LEVELS, state } from './state.js';
import { connectView } from './view.js';

export async function startPlay() {
  connectView({
    board: renderPlayBoard,
    panels: renderPanels,
    engine: renderEngine,
    grades: renderGrades,
    controls: syncControls,
    botBar: renderBotBar,
    botGameOver: announceBotResult,
    opponentThinking: showOpponentThinking,
    undoMove,
  });
  await loadOpeningBook();
  enablePlayBoard();
  enableControls();
  if (!restoreSavedGame()) startNewGame('w');
  provideService(ServiceName.PLAY, {
    openBotDialog,
    currentGame: () => ({ sans: [...state.line], color: state.myColor, opponentName: opponentName() }),
    analysisEngines: [helperEngine, liveEngine],
    describeOpening: sans => openingBook.describe(sans),
  });
  startEngines();
}

const opponentName = () => (state.bot ? `Bot (${BOT_LEVELS[state.bot.level].name})` : 'Adversário');

async function startEngines() {
  const [isLiveReady, isHelperReady] = await Promise.all([liveEngine.init(), helperEngine.init()]);
  analysis.status = isLiveReady ? EngineStatus.READY : EngineStatus.FAILED;
  if (isLiveReady && !isHelperReady) console.warn('motor auxiliar indisponível');
  renderEngine();
  startAnalysis();
  gradeCurrentMoveSoon();
  letOpponentPlay();
}

function renderPanels() {
  const opening = currentOpening();
  renderStatus();
  renderOpeningPanel(opening);
  renderSuggestions();
  renderAlerts();
  renderTabs(opening);
  renderMoves();
}

function renderEngine() {
  renderEnginePanel();
  if (areSuggestionsFollowingEngine() && analysis.isOn && analysis.status === EngineStatus.READY) renderSuggestions();
  else renderPlayArrows();
}

function renderGrades() {
  renderMoves();
  renderGradeBadges();
}

function renderMoves() {
  saveGame();
  renderMoveList();
}

/** Desfaz o lance avisado como erro, mesmo que o oponente já tenha respondido. */
function undoMove(ply, san) {
  if (state.line[ply - 1] === san) goToPly(ply - 1);
  else stepBack();
}
