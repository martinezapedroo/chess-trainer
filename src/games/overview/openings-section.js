import { OPENING_COURSES } from '../../data/courses.js';
import { unique } from '../../shared/collections.js';
import { signOf } from '../../shared/evaluation.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { RESULT_LETTERS, dateText, opponentName } from '../game-text.js';
import { BAD_START, GOOD_START, OTHER_OPENINGS, openingResults } from '../statistics/opening-results.js';
import { MIN_GAMES_TO_JUDGE, resultOf } from '../statistics/results.js';
import { formatNumber, formatPercent, formatScore, resultBar, section, smallButton } from './html.js';

const VISIBLE_OPENINGS = 6;
const VISIBLE_VARIATIONS = 3;
const VISIBLE_GAMES = 3;
const MIN_GAMES_TO_COMPARE = 5;

const TEXTS = {
  w: { title: 'Aberturas de brancas', intro: 'As que mais aparecem quando você começa.' },
  b: { title: 'Defesas de pretas', intro: 'O que você mais enfrenta e como responde.' },
};

/** Aberturas do período e, à parte, as que o jogador deixou de usar. */
export function openingsSection(overview, color) {
  const { games, history, recentGames } = overview;
  const isNamed = ({ family }) => family !== OTHER_OPENINGS;
  const activeFamilies = unique(recentGames.filter(game => game.color === color).map(game => game.o.fam));
  const isActive = ({ family }) => activeFamilies.includes(family);
  const current = openingResults(games, color).filter(opening => isNamed(opening) && isActive(opening));
  const abandoned = openingResults(history, color).filter(opening => isNamed(opening) && !isActive(opening));
  const previousGames = history.filter(game => !games.includes(game));
  const context = {
    previous: new Map(openingResults(previousGames, color).map(opening => [opening.family, opening.results])),
    isWeak: ({ family }) => overview.weakOpenings.some(weak => weak.family === family && weak.color === color),
  };
  return section(TEXTS[color].title, currentHtml(current, color, overview, context) + abandonedHtml(abandoned, context));
}

function currentHtml(openings, color, { results, focus }, context) {
  if (!openings.length) return '<p class="small">Nenhuma partida neste período.</p>';
  const colorResults = color === 'w' ? results.white : results.black;
  const average = colorResults.total && !focus.opening ? ` Sua média: ${formatPercent(colorResults.score)}.` : '';
  const row = opening => openingRow(opening, context);
  const hiddenCount = openings.length - VISIBLE_OPENINGS;
  return `<p class="muted small" style="margin:0 0 4px">${TEXTS[color].intro}${average}</p>${openings.slice(0, VISIBLE_OPENINGS).map(row).join('')}${hiddenCount > 0
    ? `<details><summary class="gmoreop">Outras ${hiddenCount}</summary>${openings.slice(VISIBLE_OPENINGS).map(row).join('')}</details>` : ''}`;
}

const abandonedHtml = (openings, context) => (openings.length
  ? `<details><summary class="gmoreop">Que você não joga há um tempo (${openings.length})</summary><p class="muted small" style="margin:0">Não aparecem nas suas partidas recentes, então ficam fora das recomendações.</p>${openings.map(opening => openingRow(opening, context)).join('')}</details>` : '');

function openingRow(opening, { previous, isWeak }) {
  const { family, color, games, results } = opening;
  const name = escapeHtml(family);
  const score = results.total ? `<span class="gop-r"><b>${formatPercent(results.score)}</b>${resultBar(results)}</span>` : '';
  return `<details class="gop" data-op="${name}" data-c="${color}"><summary><span class="gop-n"><b>${name}</b>${isWeak(opening) ? ' <span class="tbadge l">Treinar</span>' : ''}<span class="muted small">${pluralize(games.length, 'partida')}${results.total ? ` · ${formatScore(results)}` : ''}</span></span>${score}</summary>
        <div class="gop-in">${detailsHtml(opening, previous.get(family))}</div></details>`;
}

function detailsHtml(opening, previousResults) {
  const { results, lastPlayed, games } = opening;
  const course = OPENING_COURSES.find(({ id }) => id === opening.courseId);
  return [
    results.total < MIN_GAMES_TO_JUDGE ? '<p class="gfew">Poucas partidas para julgar.</p>' : '',
    comparisonHtml(results, previousResults),
    lastPlayed ? `<p>Última vez: ${dateText({ date: lastPlayed }) || lastPlayed}.</p>` : '',
    evaluationHtml(opening.evaluation),
    variationsHtml(opening.variations),
    course ? courseHtml(course, opening) : '',
    `<div class="row">${course ? smallButton(`data-ocourse="${course.id}"`, 'Abrir o curso', 'soft') : '<span class="muted small">Ainda não há curso desta abertura no site.</span>'}</div>`,
    `<p class="small muted" style="margin-bottom:0">Últimas: ${games.slice(0, VISIBLE_GAMES).map(gameLink).join(' · ')}</p>`,
  ].join('');
}

function comparisonHtml(results, previous) {
  const canCompare = previous && previous.total >= MIN_GAMES_TO_COMPARE && results.total >= MIN_GAMES_TO_COMPARE;
  return canCompare
    ? `<p>Antes deste período: ${formatPercent(previous.score)} em ${previous.total} partidas. Agora: <b>${formatPercent(results.score)}</b> em ${results.total}.</p>` : '';
}

function evaluationHtml(evaluation) {
  if (evaluation === null) return '';
  const pawns = `${signOf(evaluation)}${formatNumber(Math.abs(evaluation) / 100, 1)}`;
  return `<p>Depois do lance 10, sua posição fica em média em <b>${pawns}</b>${startVerdict(evaluation)}.</p>`;
}

function startVerdict(evaluation) {
  if (evaluation <= BAD_START) return ': você já sai da abertura pior';
  return evaluation >= GOOD_START ? ': a abertura vai bem, e o que falta vem depois' : ', ou seja, equilibrada';
}

const variationsHtml = variations => (variations.length
  ? `<p>Mais comuns: ${variations.slice(0, VISIBLE_VARIATIONS).map(({ name, count }) => `${escapeHtml(name)} (${count})`).join('; ')}.</p>` : '');

function courseHtml(course, { gamesLeftFirst, gamesInCourse }) {
  const outcome = gamesLeftFirst
    ? `você saiu da linha antes do adversário em ${gamesLeftFirst} de ${pluralize(gamesInCourse, 'partida')}.`
    : 'você seguiu as linhas até o adversário sair delas.';
  return `<p>Curso ${escapeHtml(course.name)}: ${outcome}</p>`;
}

function gameLink(game) {
  const label = `${escapeHtml(opponentName(game))} (${RESULT_LETTERS[resultOf(game)]})`;
  return game.r ? `<button class="linkbtn" data-ogame="${game.id}">${label}</button>` : label;
}
