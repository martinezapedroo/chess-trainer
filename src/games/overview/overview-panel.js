import { OPENING_COURSES } from '../../data/courses.js';
import { BACK_ICON, byId, onClick } from '../../shared/dom.js';
import { ServiceName, findService } from '../../shared/services.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { analysisRun } from '../analysis-run.js';
import { renderGamesBoard } from '../board.js';
import { library } from '../library.js';
import { PACES } from '../importing/chess-com-import.js';
import { openHome, openReport } from '../navigation.js';
import { analyzeNextBatch } from '../panels/home-panel.js';
import { View, refresh, screen, showLine } from '../screen.js';
import { trainFromWorst } from '../training/sequence-training.js';
import { evolutionSection } from './evolution-section.js';
import { formatPercent, formatScore, resultBar, smallSampleWarning } from './html.js';
import { mistakesPanel, mistakesWithTactic } from './mistakes-section.js';
import { labelOpenings } from './opening-labels.js';
import { openingsSection } from './openings-section.js';
import { buildOverview } from './overview-data.js';
import { bindRatingChart, ratingSection } from './rating-section.js';
import { summarySection } from './summary-section.js';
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
  const expanded = expandedOpenings(panel);
  const overview = buildOverview({ games: allGames, filter: library.overviewFilter, library });
  const heldBackCount = analysisRun ? 0 : library.heldBackCount;
  panel.innerHTML = `${mainPanel(overview, heldBackCount)}
    <div class="panel"><h3>Aberturas e defesas</h3>${openingsSection(overview, 'w')}${openingsSection(overview, 'b')}</div>
    ${mistakesPanel(overview, { heldBackCount, library })}
    ${timeAndResultPanel(overview)}`;
  bindFilters(panel);
  bindActions(panel, overview);
  bindOpenings(panel, allGames, expanded);
  bindRatingChart(overview);
}

// ---------- resumo ----------

function mainPanel(overview, heldBackCount) {
  const { games, analyzed, results } = overview;
  return `<div class="panel" id="oroot"><button class="linkbtn" id="ohome">${BACK_ICON}Minhas partidas</button>
    <h3 style="margin-top:6px">Relatório geral</h3>
    <p class="muted small" style="margin:0">${pluralize(games.length, 'partida')}, ${pluralize(analyzed.length, 'analisada')} com o motor.${analyzed.length < games.length ? ' Erros e táticas vêm só das analisadas.' : ''}</p>
    ${paceFilter(overview)}${periodFilter(overview)}
    <p class="small" style="margin:10px 0 0">Aproveitamento: vitória vale 1 ponto e empate, meio.</p>
    ${smallSampleWarning(results.all.total, MIN_GAMES_WITH_RESULT, 'partida com resultado', 'partidas com resultado')}
    <div class="gtiles">${scoreTile('no total', results.all)}${scoreTile('brancas', results.white)}${scoreTile('pretas', results.black)}</div>
    ${summarySection(overview)}${evolutionSection(overview, heldBackCount)}${ratingSection(overview)}</div>`;
}

const filterButton = (attribute, label, isSelected) =>
  `<button class="btn sm ${isSelected ? 'soft' : ''}" ${attribute} aria-pressed="${isSelected}">${label}</button>`;

const paceFilter = ({ paces, pace: selected }) => (paces.length > 1
  ? `<div class="gwho" role="group" aria-label="Ritmo">${paces.map(({ pace, count }) => filterButton(`data-opace="${pace}"`, `${PACE_NAMES[pace] || escapeHtml(pace)} (${count})`, pace === selected)).join('')}</div>` : '');

const periodFilter = ({ periods, days: selected }) => (periods.length > 1
  ? `<div class="gwho" role="group" aria-label="Período" style="margin-top:0">${periods.map(({ days, name, count }) => filterButton(`data-odays="${days}"`, `${name} (${count})`, days === selected)).join('')}</div>` : '');

const scoreTile = (label, results) =>
  `<div><b>${results.total ? formatPercent(results.score) : '–'}</b><span>${label}</span>${resultBar(results)}<small>${formatScore(results)}</small></div>`;

// ---------- ações ----------

function bindFilters(panel) {
  const applyFilter = filter => {
    screen.openingOnBoard = '';
    library.setOverviewFilter(filter);
    refresh();
  };
  onClick(panel, '[data-odays]', ({ dataset }) => applyFilter({ days: Number(dataset.odays) }));
  onClick(panel, '[data-opace]', ({ dataset }) => applyFilter({ pace: dataset.opace }));
}

function bindActions(panel, { diagnoses, analyzed }) {
  const mistakesOfTopic = topicId => diagnoses.find(({ topic }) => topic.id === topicId).mistakes;
  const train = entries => trainFromWorst(entries, View.OVERVIEW);
  onClick(panel, '#ohome', openHome);
  onClick(panel, '[data-omore]', analyzeNextBatch);
  onClick(panel, '[data-otopic]', ({ dataset }) => train(mistakesOfTopic(dataset.otopic)));
  onClick(panel, '[data-okind]', ({ dataset }) => train(mistakesWithTactic(analyzed, dataset.okind)));
  onClick(panel, '[data-ogame]', ({ dataset }) => openReport(library.findById(dataset.ogame), { origin: View.OVERVIEW }));
  onClick(panel, '[data-ogo]', ({ dataset }) => byId(dataset.ogo).scrollIntoView({ behavior: 'smooth' }));
  onClick(panel, '[data-ocourse]', ({ dataset }) =>
    findService(ServiceName.OPENINGS).openCourse(OPENING_COURSES.find(({ id }) => id === dataset.ocourse)));
}

// ---------- abertura escolhida, no tabuleiro ao lado ----------

const openingElements = panel => [...panel.querySelectorAll('details.gop')];
const openingKey = ({ dataset }) => dataset.c + dataset.op;
const expandedOpenings = panel => openingElements(panel).filter(element => element.open).map(openingKey);

function bindOpenings(panel, games, expanded) {
  openingElements(panel).forEach(element => {
    if (expanded.includes(openingKey(element))) element.open = true;
    element.addEventListener('toggle', () => {
      if (element.open) showOpening(games, element.dataset);
    });
  });
}

function showOpening(games, { c: color, op: family }) {
  const example = games.find(game => game.color === color && game.o.fam === family && game.o.ply);
  if (!example) return;
  showLine(example.sans.slice(0, example.o.ply), example.o.ply);
  Object.assign(screen, { isFlipped: color === 'b', openingOnBoard: family });
  byId('gstatus').textContent = family;
  renderGamesBoard();
}
