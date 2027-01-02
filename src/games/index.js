import { byId, isSmallScreen, isTextField, scrollToBoard as scrollBoardIntoView } from '../shared/dom.js';
import { ServiceName, provideService } from '../shared/services.js';
import { showToast } from '../shared/toast.js';
import { Mode, isModeActive, onModeChange } from '../shell/navigation.js';
import { enableTrainingControls } from '../shell/training-controls.js';
import { connectAnalysis } from './analysis-run.js';
import { STEP_BUTTONS, enableGamesBoard, renderGamesBoard } from './board.js';
import { connectImport, importForm } from './importing/chess-com-import.js';
import { reportBoardGame } from './importing/board-game.js';
import { library } from './library.js';
import { connectNavigation, goBack, openReport, step } from './navigation.js';
import { renderOverview } from './overview/overview-panel.js';
import { showAnalysisProgress } from './panels/analysis-progress.js';
import { featureWorstMistake, renderHome } from './panels/home-panel.js';
import { showImportProgress } from './panels/import-form.js';
import { renderReport, showCurrentPosition } from './panels/report-panel.js';
import { renderSides } from './panels/sides-panel.js';
import { renderTraining } from './panels/training-panel.js';
import { LIST_VIEWS, View, connectScreen, screen } from './screen.js';
import { Stage, exercise } from './training/sequence-training.js';

const RENDERERS = {
  [View.HOME]: renderHome,
  [View.SIDES]: renderSides,
  [View.OVERVIEW]: renderOverview,
  [View.REPORT]: renderReport,
  [View.TRAINING]: renderTraining,
};
const VIEWS_WITH_SUMMARY = [View.HOME, View.OVERVIEW];
const SCROLL_THRESHOLD = 200;
const panel = byId('gpanel');

export function startGames() {
  connectScreen({
    changed: render,
    listShown: scrollToTop,
    boardShown: () => scrollBoardIntoView(byId('gstatus')),
    reloaded: renderIfIdle,
  });
  connectNavigation({ plyShown: renderPosition });
  connectAnalysis({ progressed: showAnalysisProgress, gameAnalyzed: renderAnalyzedGame, finished: announceReports });
  connectImport({ progressed: showImportProgress });
  onModeChange(Mode.GAMES, () => {
    if (library.gamesWithoutSide.length && screen.view === View.HOME) screen.view = View.SIDES;
    render();
  });
  enableGamesBoard();
  enableTrainingControls(Mode.GAMES, { ...STEP_BUTTONS, flip: 'gflip', leave: 'gleave' }, { step, flip, leave: goBack });
  provideService(ServiceName.GAMES, { reportBoardGame });
}

function render() {
  const section = byId('games');
  const isList = LIST_VIEWS.includes(screen.view);
  if (screen.view === View.HOME) featureWorstMistake();
  renderGamesBoard();
  section.classList.toggle('tlist', isList);
  section.classList.toggle('seqdone', screen.view === View.TRAINING && exercise.stage === Stage.DONE);
  byId('gleave').hidden = isList;
  RENDERERS[screen.view](panel);
}

function renderPosition() {
  renderGamesBoard();
  showCurrentPosition(panel);
}

function flip() {
  screen.isFlipped = !screen.isFlipped;
  renderGamesBoard();
}

function scrollToTop() {
  if (isSmallScreen() || scrollY > SCROLL_THRESHOLD) scrollTo(0, 0);
}

/** Dados novos da conta só redesenham a tela se não atrapalharem o que o usuário está fazendo. */
function renderIfIdle() {
  const isTyping = document.activeElement && isTextField(document.activeElement);
  if (isModeActive(Mode.GAMES) && !isTyping && !importForm.job && VIEWS_WITH_SUMMARY.includes(screen.view)) render();
}

function renderAnalyzedGame() {
  if (VIEWS_WITH_SUMMARY.includes(screen.view)) render();
  else showAnalysisProgress();
}

function announceReports(games) {
  const isWatching = isModeActive(Mode.GAMES);
  const [firstGame] = games;
  if (games.length === 1 && firstGame.r && isWatching && screen.view === View.HOME) openReport(firstGame);
  else render();
  if (!isWatching) showToast('Relatório pronto: veja em Minhas partidas.', { duration: 4500 });
}
