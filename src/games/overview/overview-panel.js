import { OPENING_COURSES } from '../../data/courses.js';
import { BACK_ICON, byId, onClick } from '../../shared/dom.js';
import { ServiceName, findService } from '../../shared/services.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { analysisRun, startAnalysis, stopAnalysis } from '../analysis-run.js';
import { renderGamesBoard } from '../board.js';
import { library } from '../library.js';
import { NO_FOCUS } from '../statistics/focus.js';
import { PACES } from '../importing/chess-com-import.js';
import { openHome, openReport } from '../navigation.js';
import { showAnalysisProgress } from '../panels/analysis-progress.js';
import { analyzeNextBatch } from '../panels/home-panel.js';
import { View, refresh, screen, scrollToList, showLine } from '../screen.js';
import { trainFromWorst } from '../training/sequence-training.js';
import { causesSection } from './causes-section.js';
import { evolutionSection } from './evolution-section.js';
import { filterButton, focusFilter } from './focus-filter.js';
import { formatPercent, formatScore, resultBar, smallSampleWarning } from './html.js';
import { mistakesPanel, mistakesWithTactic } from './mistakes-section.js';
import { labelOpenings } from './opening-labels.js';
import { openingsSection } from './openings-section.js';
import { buildOverview } from './overview-data.js';
import { bindRatingChart, ratingSection } from './rating-section.js';
import { conclusionHtml, contextHtml, planSection } from './summary-section.js';
import { timeAndResultPanel } from './time-section.js';

const PACE_NAMES = { ...PACES, bot: 'Contra o bot', outro: 'Sem ritmo informado' };
const MIN_GAMES_WITH_RESULT = 10;

let isLabeling = false;

export function renderOverview(panel) {
  const games = library.newestFirst().filter(game => game.color);
  if (!games.length) openHome();
  else if (games.some(game => !game.o)) renderLabeling(panel, games);
  else renderReport(panel, games);
}

/** Na primeira vez, dá nome às aberturas antes de mostrar o relatório. */
async function renderLabeling(panel, games) {
  byId('gstatus').textContent = 'Relatório geral';
  panel.innerHTML = '<div class="panel"><h3>Relatório geral</h3><p class="muted small" role="status" id="oload">Lendo as aberturas…</p></div>';
  if (isLabeling) return;
  isLabeling = true;
  try {
    await labelOpenings(games, showLabelingProgress);
    library.save();
  } catch (error) {
    console.error('relatório geral', error);
    panel.innerHTML = '<div class="panel"><p>Não consegui montar o relatório. Recarregue a página e tente de novo.</p></div>';
    return;
  } finally {
    isLabeling = false;
  }
  if (screen.view === View.OVERVIEW) refresh();
}

function showLabelingProgress(done, total) {
  const label = byId('oload');
  if (label) label.textContent = `Lendo as aberturas… ${done} de ${total}`;
}

function renderReport(panel, allGames) {
  byId('gstatus').textContent = screen.openingOnBoard || 'Toque em uma abertura para vê-la aqui';
  const expanded = expandedKeys(panel);
  const overview = buildOverview({ games: allGames, filter: library.overviewFilter, focus: screen.overviewFocus, library });
  const shownColors = ['w', 'b'].filter(color => overview.games.some(game => game.color === color));
  const heldBackCount = analysisRun ? 0 : library.heldBackCount;
  panel.innerHTML = `${mainPanel(overview, heldBackCount)}
    <div class="panel"><h3>Aberturas e defesas</h3>${shownColors.map(color => openingsSection(overview, color)).join('')}</div>
    ${mistakesPanel(overview, { heldBackCount, library })}
    ${timeAndResultPanel(overview)}`;
  bindFilters(panel);
  bindActions(panel, overview);
  bindDetails(panel, allGames, expanded);
  bindRatingChart(overview);
  showAnalysisProgress();
}

// ---------- resumo ----------

function mainPanel(overview, heldBackCount) {
  const { games, analyzed, results, focus, focused } = overview;
  return `<div class="panel" id="oroot"><button class="linkbtn" id="ohome">${BACK_ICON}Minhas partidas</button>
    <h3 style="margin-top:6px">Relatório geral</h3>
    <p class="muted small" style="margin:0">${pluralize(games.length, 'partida')}, ${pluralize(analyzed.length, 'analisada')} com o motor.${analyzed.length < games.length ? ' Erros e táticas vêm só das analisadas.' : ''}</p>
    <div style="margin-top:12px">${paceFilter(overview)}${periodFilter(overview)}${focusFilter(overview)}</div>
    <p class="small" style="margin:10px 0 0">Aproveitamento: vitória vale 1 ponto e empate, meio.</p>
    ${smallSampleWarning(focused.total, MIN_GAMES_WITH_RESULT, 'partida com resultado', 'partidas com resultado')}
    <div class="gtiles">${scoreTile('no total', results.all, '', focus)}${scoreTile('brancas', results.white, 'w', focus)}${scoreTile('pretas', results.black, 'b', focus)}</div>
    ${focus.opening ? `<p class="small" style="margin:10px 0 0">Com os filtros: <b>${formatPercent(focused.score)}</b> (${formatScore(focused)}).</p>` : ''}${conclusionHtml(overview)}${contextHtml(overview)}
    ${planSection(overview)}${causesSection(overview)}${evolutionSection(overview, heldBackCount)}${ratingSection(overview)}</div>`;
}

const paceFilter = ({ paces, pace: selected }) => (paces.length > 1
  ? `<div class="gwho" role="group" aria-label="Ritmo">${paces.map(({ pace, count }) => filterButton(`data-opace="${pace}"`, `${PACE_NAMES[pace] || escapeHtml(pace)} (${count})`, pace === selected)).join('')}</div>` : '');

const periodFilter = ({ periods, days: selected }) => (periods.length > 1
  ? `<div class="gwho" role="group" aria-label="Período" style="margin-top:0">${periods.map(({ days, name, count }) => filterButton(`data-odays="${days}"`, `${name} (${count})`, days === selected)).join('')}</div>` : '');

/** Tocar no resultado de uma cor filtra o relatório por ela. */
const scoreTile = (label, results, color, focus) =>
  `<button data-ocolor="${color}" aria-pressed="${color === focus.color}"><b>${results.total ? formatPercent(results.score) : '–'}</b><span>${label}</span>${resultBar(results)}<small>${formatScore(results)}</small></button>`;

// ---------- ações ----------

function applyFocus(focus) {
  Object.assign(screen, { overviewFocus: focus, openingOnBoard: '' });
  refresh();
}

function bindFilters(panel) {
  const applyFilter = filter => {
    screen.openingOnBoard = '';
    library.setOverviewFilter(filter);
    refresh();
  };
  onClick(panel, '[data-odays]', ({ dataset }) => applyFilter({ days: Number(dataset.odays) }));
  onClick(panel, '[data-opace]', ({ dataset }) => applyFilter({ pace: dataset.opace }));
  onClick(panel, '[data-ocolor]', ({ dataset }) => applyFocus({ color: dataset.ocolor, opening: '' }));
  onClick(panel, '#oclear', () => applyFocus(NO_FOCUS));
  onClick(panel, '[data-ofocus]', ({ dataset }) => {
    const separator = dataset.ofocus.indexOf('|');
    applyFocus({ color: dataset.ofocus.slice(0, separator), opening: dataset.ofocus.slice(separator + 1) });
    scrollToList();
  });
  byId('oopening').onchange = ({ target }) => applyFocus({ ...screen.overviewFocus, opening: target.value });
}

function bindActions(panel, { analyzed, losses }) {
  const train = entries => trainFromWorst(entries, View.OVERVIEW);
  onClick(panel, '#ohome', openHome);
  onClick(panel, '[data-omore]', analyzeNextBatch);
  onClick(panel, '[data-ocause]', ({ dataset }) => train(decisiveMistakes(losses, dataset.ocause)));
  onClick(panel, '[data-oshow]', ({ dataset }) => showDetails(panel, dataset.oshow));
  onClick(panel, '[data-olosses]', () => analyzeLosses(losses.pending));
  onClick(panel, '#gstop', stopAnalysis);
  onClick(panel, '[data-omoment]', ({ dataset }) => {
    const [gameId, ply] = dataset.omoment.split(':');
    openReport(library.findById(gameId), { ply: Number(ply) - 1, origin: View.OVERVIEW });
  });
  onClick(panel, '[data-okind]', ({ dataset }) => train(mistakesWithTactic(analyzed, dataset.okind)));
  onClick(panel, '[data-ogame]', ({ dataset }) => openReport(library.findById(dataset.ogame), { origin: View.OVERVIEW }));
  onClick(panel, '[data-ocourse]', ({ dataset }) =>
    findService(ServiceName.OPENINGS).openCourse(OPENING_COURSES.find(({ id }) => id === dataset.ocourse)));
}

const decisiveMistakes = ({ causes }, wantedCause) => causes.find(({ cause }) => cause === wantedCause).cases.filter(({ mistake }) => mistake);

/** As derrotas passam na frente das outras partidas guardadas. */
function analyzeLosses(pending) {
  library.releaseBatch(pending);
  library.save();
  startAnalysis();
}

function showDetails(panel, key) {
  const element = panel.querySelector(`[data-keep="${key}"]`);
  element.open = true;
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- o que está aberto na página ----------

const keyedDetails = panel => [...panel.querySelectorAll('details[data-op],details[data-keep]')];
const detailsKey = ({ dataset }) => dataset.keep ?? dataset.c + dataset.op;
const expandedKeys = panel => keyedDetails(panel).filter(element => element.open).map(detailsKey);

function bindDetails(panel, games, expanded) {
  keyedDetails(panel).forEach(element => {
    if (expanded.includes(detailsKey(element))) element.open = true;
    if (!element.dataset.op) return;
    element.addEventListener('toggle', () => {
      if (element.open) showOpening(games, element.dataset);
    });
  });
}

/** Mostra a abertura escolhida no tabuleiro ao lado. */
function showOpening(games, { c: color, op: family }) {
  const example = games.find(game => game.color === color && game.o.fam === family && game.o.ply);
  if (!example) return;
  showLine(example.sans.slice(0, example.o.ply), example.o.ply);
  Object.assign(screen, { isFlipped: color === 'b', openingOnBoard: family });
  byId('gstatus').textContent = family;
  renderGamesBoard();
}
