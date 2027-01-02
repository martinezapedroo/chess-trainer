import { OPENING_COURSES } from '../../data/courses.js';
import { figurineText } from '../../shared/notation.js';
import { lowerColorName } from '../../shared/pieces.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { MIN_GAMES_TO_JUDGE } from '../statistics/results.js';
import { Cause } from '../statistics/loss-causes.js';
import { CAUSE_TEXTS, traitsSentence } from './cause-texts.js';
import { formatPercent, section, smallButton } from './html.js';

const MIN_CASES_TO_RECOMMEND = 2;
const MIN_SHARE_TO_RECOMMEND = 0.2;
const MAX_CAUSES = 3;
const COLOR_GAP = 15;

/** O que estudar, em ordem: as causas que mais custaram e a abertura que mais pesou. */
export function planSection(overview) {
  const steps = [...costliestCauses(overview), weakestStart(overview)].filter(Boolean);
  return steps.length ? section('Seu foco agora', steps.map(stepHtml).join('')) : '';
}

const stepHtml = ({ title, evidence, advice, buttons }, index) =>
  `<div class="gtopic"><h4><i>${index + 1}</i><span>${title}</span></h4><p>${evidence}</p><p>${advice}</p>${buttons ? `<div class="row">${buttons}</div>` : ''}</div>`;

function costliestCauses({ losses: { causes, cases }, time, winning }) {
  const isRelevant = ({ cases: { length } }) => length >= MIN_CASES_TO_RECOMMEND && length / cases.length >= MIN_SHARE_TO_RECOMMEND;
  return causes.filter(isRelevant).slice(0, MAX_CAUSES).map(({ cause, cases: mine, traits }, index) => {
    const { title, meaning, study } = CAUSE_TEXTS[cause];
    const trainable = mine.filter(({ mistake }) => mistake).length;
    return {
      title,
      evidence: `<b>${mine.length} das ${cases.length}</b> partidas explicadas. ${meaning}${traitsSentence(cause, traits)}${proofText(cause, { time, winning })}`,
      advice: study,
      buttons: (trainable ? smallButton(`data-ocause="${cause}"`, `Treinar ${pluralize(trainable, 'posição', 'posições')}`, index ? 'soft' : 'primary') : '')
        + smallButton(`data-oshow="causa-${cause}"`, 'Ver as partidas'),
    };
  });
}

/** O número da partida inteira que confirma a causa. */
function proofText(cause, { time, winning }) {
  if (cause === Cause.CLOCK) return clockText(time);
  return cause === Cause.MISSED_WIN && winning ? ` Ao todo, você venceu <b>${winning.won} das ${winning.total}</b> partidas em que teve posição ganha.` : '';
}

const MIN_GAMES_WITH_CLOCK = 3;
const CLOCK_GAP = 0.1;

function clockText({ remaining: { games, mine, opponent } }) {
  if (games < MIN_GAMES_WITH_CLOCK || opponent - mine < CLOCK_GAP) return '';
  return ` No lance 20, sobram em média <b>${formatPercent(mine * 100)}</b> do seu tempo e ${formatPercent(opponent * 100)} do dele.`;
}

function weakestStart({ weakFirstMove, weakOpenings: [weakOpening], focused }) {
  if (weakFirstMove) return firstMoveStep(weakFirstMove);
  return weakOpening ? openingStep(weakOpening, focused) : null;
}

function firstMoveStep({ color, firstMove, results, others }) {
  const course = color === 'b' && OPENING_COURSES.find(each => each.color === color && each.lines[0].moves.startsWith(`${firstMove} `));
  return {
    title: `${color === 'w' ? 'Começar com' : 'Responder a'} 1.${figurineText(firstMove)}`,
    evidence: `De ${lowerColorName(color)}, você fez <b>${formatPercent(results.score)}</b> em ${results.total} partidas com este lance e ${formatPercent(others.score)} nas outras ${others.total}.`,
    advice: color === 'b' ? 'Escolha uma defesa só contra este lance e jogue sempre ela: os planos se repetem e você erra menos.' : 'Escolha uma linha só para este começo e repita até conhecer os planos.',
    buttons: (course ? smallButton(`data-ocourse="${course.id}"`, `Curso: ${escapeHtml(course.name)}`, 'soft') : '')
      + smallButton(`data-ofocus="${color}|lance:${firstMove}"`, 'Ver só estas partidas'),
  };
}

function openingStep({ family, color, courseId, results }, focused) {
  const course = OPENING_COURSES.find(({ id }) => id === courseId);
  return {
    title: escapeHtml(family),
    evidence: `De ${lowerColorName(color)}, rende <b>${formatPercent(results.score)}</b> em ${results.total} partidas recentes; sua média é ${formatPercent(focused.score)}.`,
    advice: 'Reveja as primeiras jogadas e em que lance você costuma ficar pior.',
    buttons: (course ? smallButton(`data-ocourse="${course.id}"`, 'Abrir o curso', 'soft') : '')
      + smallButton(`data-ofocus="${color}|${escapeHtml(`nome:${family}`)}"`, 'Ver só estas partidas'),
  };
}

// ---------- resposta em uma frase ----------

const MIN_CASES_TO_CONCLUDE = 5;
const MAIN_SHARE = 0.5;

/** O que mais explica os resultados, ou nada quando há poucas partidas explicadas. */
export function conclusionHtml({ losses: { cases, causes, common }, focus }) {
  if (cases.length < MIN_CASES_TO_CONCLUDE) return '';
  const color = focus.color ? `, de ${lowerColorName(focus.color)},` : '';
  const text = common.wasWinning / cases.length >= MAIN_SHARE
    ? `Seu maior problema${color} não é chegar a uma boa posição, é vencer depois: em ${common.wasWinning} das ${cases.length} partidas que você não venceu, você esteve ganhando.`
    : `O que mais pesou${color} foi “${CAUSE_TEXTS[causes[0].cause].title.toLowerCase()}”: ${causes[0].cases.length} das ${cases.length} partidas que você não venceu.`;
  return `<div class="tmsg learn" style="margin-top:14px">${text}</div>`;
}

// ---------- contexto do resultado ----------

const CLOSE_RATINGS = 25;
const CONTEXTS = [weakColorText, previousPeriodText, opponentsText];

/** O que ajuda a ler o percentual: a cor mais fraca, o período anterior e a força dos adversários. */
export function contextHtml(overview) {
  const texts = CONTEXTS.map(describe => describe(overview)).filter(Boolean);
  return texts.length ? `<ul class="gfacts">${texts.map(text => `<li>${text}</li>`).join('')}</ul>` : '';
}

function weakColorText({ focus, results: { white, black } }) {
  const isComparable = !focus.color && !focus.opening && Math.min(white.total, black.total) >= MIN_GAMES_TO_JUDGE;
  if (!isComparable || Math.abs(white.score - black.score) < COLOR_GAP) return null;
  const color = white.score < black.score ? 'w' : 'b';
  return `Sua cor mais fraca são as <b>${lowerColorName(color)}</b>. <button class="linkbtn" data-ocolor="${color}">Ver por quê</button>`;
}

function previousPeriodText({ previous, focused, days }) {
  if (!previous || Math.min(previous.total, focused.total) < MIN_GAMES_TO_JUDGE) return null;
  return `Nos ${days} dias anteriores, com os mesmos filtros: ${formatPercent(previous.score)} em ${previous.total} partidas. Agora: <b>${formatPercent(focused.score)}</b> em ${focused.total}.`;
}

function opponentsText({ ratingGap }) {
  if (ratingGap === null) return null;
  const gap = Math.round(Math.abs(ratingGap));
  return gap < CLOSE_RATINGS
    ? 'Seus adversários tinham, em média, o mesmo rating que você: a diferença não veio daí.'
    : `Seus adversários tinham, em média, ${gap} pontos de rating a ${ratingGap > 0 ? 'mais' : 'menos'} que você.`;
}
