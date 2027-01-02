import { byId, confirmWithSecondClick, onClick } from '../../shared/dom.js';
import { lowerColorName } from '../../shared/pieces.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { analysisRun, startAnalysis, stopAnalysis } from '../analysis-run.js';
import { importantMistakes } from '../categories.js';
import { ANALYSIS_BATCH } from '../game-library.js';
import { RESULT_LETTERS, RESULT_NAMES, dateText, numberedMove, opponentName, resultText } from '../game-text.js';
import { importForm, importFromChessCom, stopImport } from '../importing/chess-com-import.js';
import { identifyPlayer } from '../importing/identify-player.js';
import { library } from '../library.js';
import { openOverview, openReport } from '../navigation.js';
import { View, clearBoard, refresh, screen, scrollToList, showLine } from '../screen.js';
import { byLoss, diagnose } from '../topics.js';
import { trainFromWorst } from '../training/sequence-training.js';
import { showAnalysisProgress } from './analysis-progress.js';
import { bindImportForm, focusPgnBox, importFormHtml, notesHtml } from './import-form.js';
import { bindTopicCards, moreTopicsHtml, progressHtml, topicCard } from './topic-card.js';

const RECENT_GAMES = 40;
const MAIN_TOPICS = 3;
const VISIBLE_GAMES = 8;
const MIN_GAMES_FOR_OVERVIEW = 2;

const allMistakes = games => games.flatMap(game => importantMistakes(game).map(mistake => ({ game, mistake })));
const isTrained = ({ game, mistake }) => library.isTrained(game, mistake);

/** No computador, o tabuleiro ao lado mostra o erro mais caro ainda não treinado. */
export function featureWorstMistake() {
  const [worst] = allMistakes(library.analyzed().slice(0, RECENT_GAMES)).filter(entry => !isTrained(entry)).sort(byLoss);
  if (!worst) {
    clearBoard();
    screen.featuredMistake = null;
    byId('gstatus').textContent = library.analyzed().length ? 'Seu plano de estudo' : 'Envie partidas para receber um plano de estudo';
    return;
  }
  const { game, mistake } = worst;
  showLine(game.sans.slice(0, mistake.ply - 1), mistake.ply - 1);
  Object.assign(screen, { isFlipped: game.color === 'b', featuredMistake: mistake });
  byId('gstatus').innerHTML = `Seu erro mais caro: ${numberedMove(mistake.ply, mistake.san)} contra ${escapeHtml(opponentName(game))}`;
}

export function renderHome(panel) {
  if (library.games.length) renderStudyPlan(panel);
  else renderWelcome(panel);
  bindImportForm();
}

function renderWelcome(panel) {
  panel.innerHTML = `<div class="panel"><h3>Minhas partidas</h3>
        <p>Envie partidas que você jogou. O site encontra os erros que mais custaram, mostra os que se repetem e monta exercícios com as suas próprias posições.</p>
        ${notesHtml()}${importFormHtml()}
        <p class="muted small" style="margin-bottom:0">Jogou contra o bot aqui no site? No fim da partida, toque em “Ver o que treinar”.</p></div>`;
}

function renderStudyPlan(panel) {
  const games = library.analyzed();
  const recent = games.slice(0, RECENT_GAMES);
  const diagnoses = diagnose(recent, library);
  const mistakes = allMistakes(recent);
  panel.innerHTML = `${activityHtml()}${overviewLinkHtml()}${games.length ? planHtml({ games, recent, diagnoses, mistakes }) : ''}
      ${gameListHtml()}`;
  showAnalysisProgress();
  bindTopicCards(panel, diagnoses, View.HOME);
  bindPlan(panel, mistakes);
  bindGameList(panel);
}

// ---------- o que está acontecendo ----------

function activityHtml() {
  const waiting = library.waitingGames.length;
  if (!analysisRun && !screen.notes.length && !waiting && !importForm.job) return '';
  const importing = importForm.job ? '<p class="small" role="status" id="ggettop" style="margin:6px 0 0">Buscando no Chess.com…</p>' : '';
  return `<div class="panel"><h3>${analysisRun ? 'Analisando' : 'Minhas partidas'}</h3>${importing}${notesHtml()}${analysisRun ? runningHtml() : resumeHtml(waiting)}</div>`;
}

const runningHtml = () => `<div style="margin:16px 0 0" role="status"><span class="tc-prog"><span class="tbar" style="max-width:none"><i id="gbar" style="width:0"></i></span></span><div class="row" style="margin-top:6px"><span class="small muted" id="gbart" style="flex:1">Preparando o motor…</span><button class="btn sm" id="gstop">Parar</button></div></div>`;

const resumeHtml = waiting => (waiting
  ? `<div class="row" style="margin-top:14px"><button class="btn primary" id="gresume">Continuar a análise (${pluralize(waiting, 'partida')})</button></div>` : '');

function overviewLinkHtml() {
  const count = library.games.filter(game => game.color).length;
  return count < MIN_GAMES_FOR_OVERVIEW ? '' : `<div class="panel"><div class="gfind" style="border:0;padding:0"><p><b>Relatório geral</b><br><span class="muted small">Aberturas, erros, táticas e tempo nas suas ${count} partidas.</span></p><button class="btn soft" id="gover">Abrir</button></div></div>`;
}

// ---------- plano de estudo ----------

function planHtml({ games, recent, diagnoses, mistakes }) {
  const pending = diagnoses.filter(({ isDone }) => !isDone);
  const main = pending.slice(0, MAIN_TOPICS);
  const others = [...pending.slice(MAIN_TOPICS), ...diagnoses.filter(({ isDone }) => isDone)];
  return `<div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:4px"><h3 style="margin:0">O que treinar agora</h3><button class="btn sm" id="gmorein" ${importForm.job ? 'disabled' : ''}>${library.lastImport ? 'Buscar novas' : 'Enviar partidas'}</button></div>
      <p class="muted small" style="margin:0">${planIntro(games.length, recent.length)}</p>
      ${main.length ? main.map((diagnosis, index) => topicCard(diagnosis, index, recent)).join('') : nothingToTrainHtml(diagnoses.length)}
      ${mistakes.length ? allMistakesHtml(mistakes) : ''}
      ${moreTopicsHtml(others, main.length, recent)}</div>`;
}

function planIntro(total, recentCount) {
  if (recentCount < 2) return 'Com mais partidas, dá para separar o que se repete do que foi só desta vez.';
  return `Da que mais custou para a que menos custou nas suas ${total > RECENT_GAMES ? `${RECENT_GAMES} partidas mais recentes` : `${recentCount} partidas`}.`;
}

const nothingToTrainHtml = hasTrained => `<div class="tmsg ok" style="margin-top:14px">${hasTrained ? 'Você treinou tudo o que apareceu até aqui. Envie partidas novas para o plano continuar.' : 'Nenhum erro importante apareceu nessas partidas.'}</div>`;

function allMistakesHtml(mistakes) {
  const trained = mistakes.filter(isTrained).length;
  return `<div class="gtopic"><h4><span>Todos os seus erros em sequência</span></h4>${progressHtml(trained, mistakes.length, `${trained} de ${pluralize(mistakes.length, 'treinado')}`)}<div class="row"><button class="btn" id="gall">${trained === mistakes.length ? 'Repetir' : 'Treinar todos'}</button></div></div>`;
}

function bindPlan(panel, mistakes) {
  onClick(panel, '#gover', openOverview);
  onClick(panel, '#gstop', stopAnalysis);
  onClick(panel, '#gresume', () => {
    screen.notes = [];
    startAnalysis();
  });
  onClick(panel, '#gall', () => trainFromWorst(mistakes, View.HOME));
  onClick(panel, '#gmorein', () => {
    const { lastImport } = library;
    if (lastImport) importFromChessCom(lastImport.user, lastImport.pace);
    else focusPgnBox();
  });
}

// ---------- lista de partidas ----------

function gameListHtml() {
  const games = library.newestFirst();
  const isCut = !screen.isListExpanded && games.length > VISIBLE_GAMES;
  return `<div class="panel"><h3>Suas partidas</h3>${(isCut ? games.slice(0, VISIBLE_GAMES) : games).map(gameRow).join('')}${isCut ? `<div class="row"><button class="btn sm" id="gmore">Mostrar todas (${games.length})</button></div>` : ''}
      ${heldBackHtml()}
      <h4 class="sec">Enviar mais partidas</h4>${importFormHtml()}
      <div class="row" style="margin-top:16px;gap:4px 18px">${playersHtml()}<button class="linkbtn" id="greset">Apagar todas as partidas</button></div></div>`;
}

function heldBackHtml() {
  const count = library.heldBackCount;
  return count && !analysisRun
    ? `<div class="row"><button class="btn soft" id="gmore20">Analisar mais ${Math.min(ANALYSIS_BATCH, count)}</button><span class="muted small">${pluralize(count, 'partida guardada', 'partidas guardadas')} sem análise</span></div>` : '';
}

const playersHtml = () => (library.players.length
  ? `<span class="muted small">Você: ${escapeHtml(library.players.join(', '))}</span><button class="linkbtn" id="gme">Não sou eu</button>` : '');

function gameRow(game) {
  const { id, r: report, lite: isHeldBack, color } = game;
  const date = dateText(game);
  return `<button class="ggame" data-game="${id}" ${report || isHeldBack ? '' : 'disabled'}><span class="gres ${report ? report.res : ''}" title="${report ? RESULT_NAMES[report.res] : ''}">${report ? RESULT_LETTERS[report.res] : '…'}</span><span><b>${escapeHtml(opponentName(game))}</b><span class="muted small">${situationOf(game)} · de ${lowerColorName(color)}${date ? ` · ${date}` : ''}</span></span><span class="muted small">${report ? mistakeCount(game) : ''}</span></button>`;
}

function situationOf(game) {
  if (game.r) return resultText(game);
  if (game.lite) return 'Toque para analisar';
  return analysisRun ? 'Na fila' : 'Análise pendente';
}

function mistakeCount(game) {
  const count = importantMistakes(game).length;
  return count ? pluralize(count, 'erro') : 'sem erros';
}

function bindGameList(panel) {
  onClick(panel, '#gmore20', analyzeNextBatch);
  onClick(panel, '#gmore', () => {
    screen.isListExpanded = true;
    refresh();
  });
  onClick(panel, '[data-game]', ({ dataset }) => openGame(library.findById(dataset.game)));
  onClick(panel, '#gme', changePlayer);
  onClick(panel, '#greset', button => confirmWithSecondClick(button, 'Clique de novo para apagar partidas, relatórios e progresso', removeAllGames));
}

export function analyzeNextBatch() {
  library.releaseNextBatch();
  library.save();
  Object.assign(screen, { view: View.HOME, notes: [] });
  refresh();
  scrollToList();
  startAnalysis();
}

function openGame(game) {
  if (game.r) {
    openReport(game);
    return;
  }
  library.release(game);
  library.save();
  screen.notes = [];
  refresh();
  startAnalysis();
}

function stopEverything() {
  stopAnalysis();
  stopImport();
  importForm.user = '';
}

function changePlayer() {
  stopEverything();
  library.forgetPlayer();
  screen.notes = [];
  identifyPlayer();
}

function removeAllGames() {
  stopEverything();
  importForm.help = null;
  library.removeAll();
  library.save();
  screen.notes = [];
  refresh();
  scrollToList();
}
