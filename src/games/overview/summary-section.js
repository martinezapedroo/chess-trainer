import { OPENING_COURSES } from '../../data/courses.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { lowerColorName } from '../../shared/pieces.js';
import { formatPercent, section, smallButton } from './html.js';

const MIN_LOSSES_ON_TIME = 2;
const WORRYING_SHARE_ON_TIME = 0.2;
const MIN_WINNING_POSITIONS = 3;
const GOOD_CONVERSION = 0.75;

/** Um recado por assunto, cada um com a prova e o que fazer. Cada função devolve { text, button } ou null. */
const FINDINGS = [costliestTopic, weakestOpening, lossesOnTime, missedWins];

export function summarySection(overview) {
  const findings = FINDINGS.map(find => find(overview)).filter(Boolean);
  return section('O que fazer primeiro', findings.length
    ? findings.map(({ text, button }) => `<div class="gfind"><p>${text}</p>${button}</div>`).join('')
    : `<p class="small">${overview.analyzed.length ? 'Nada se destacou como problema nestas partidas.' : 'Analise algumas partidas para o resumo apontar o que treinar.'}</p>`);
}

function costliestTopic({ diagnoses, analyzed }) {
  const costliest = diagnoses.find(({ mistakes }) => mistakes.length);
  return costliest && {
    text: `<b>${costliest.topic.title}</b> foi o que mais custou: ${pluralize(costliest.mistakes.length, 'erro')} em ${costliest.gameIds.length} de ${pluralize(analyzed.length, 'partida analisada', 'partidas analisadas')}.`,
    button: smallButton(`data-otopic="${costliest.topic.id}"`, 'Treinar', 'primary'),
  };
}

function weakestOpening({ weakOpenings: [weakest], results }) {
  if (!weakest) return null;
  const { family, color, courseId } = weakest;
  const hasCourse = OPENING_COURSES.some(course => course.id === courseId);
  return {
    text: `<b>${escapeHtml(family)}</b>, de ${lowerColorName(color)}, rende ${formatPercent(weakest.results.score)} em ${weakest.results.total} partidas recentes; sua média é ${formatPercent(results.all.score)}.`,
    button: hasCourse ? smallButton(`data-ocourse="${courseId}"`, 'Abrir o curso', 'soft') : '',
  };
}

function lossesOnTime({ time: { lossesOnTime: onTime, losses } }) {
  if (onTime < MIN_LOSSES_ON_TIME || onTime / losses < WORRYING_SHARE_ON_TIME) return null;
  return {
    text: `<b>O relógio</b> decidiu ${onTime} das suas ${losses} derrotas.`,
    button: smallButton('data-ogo="gtime"', 'Ver o tempo', 'soft'),
  };
}

function missedWins({ winning: { total, won } }) {
  if (total < MIN_WINNING_POSITIONS || won / total >= GOOD_CONVERSION) return null;
  return {
    text: `<b>Posições ganhas:</b> você venceu ${won} das ${total} em que teve vantagem clara.`,
    button: smallButton('data-ogo="gconv"', 'Ver mais', 'soft'),
  };
}
