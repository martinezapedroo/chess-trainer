import { formatEvaluation } from '../../shared/evaluation.js';
import { lowerColorName } from '../../shared/pieces.js';
import { capitalize, escapeHtml, pluralize } from '../../shared/text.js';
import { Ending, Result } from '../categories.js';
import { analysisRun } from '../analysis-run.js';
import { RESULT_LETTERS, dateText, numberedMove, opponentName } from '../game-text.js';
import { ANALYSIS_BATCH } from '../game-library.js';
import { resultOf } from '../statistics/results.js';
import { runningHtml } from '../panels/analysis-progress.js';
import { CAUSE_TEXTS, repeatedTraits } from './cause-texts.js';
import { section, smallButton, smallSampleWarning } from './html.js';

const MIN_CASES = 5;
const VISIBLE_CASES = 6;

const MATE_IN_SIGHT = 9000;

const peakText = ({ peak }) => (peak >= MATE_IN_SIGHT ? 'Você tinha um mate.' : `Você chegou a ${formatEvaluation(peak)}.`);

/** Uma causa por partida, com as partidas que provam cada uma. */
export function causesSection({ losses }) {
  const { lossCount, causes, cases, pending } = losses;
  if (!lossCount && !cases.length) return '';
  const largest = Math.max(1, ...causes.map(({ cases: { length } }) => length));
  const content = causes.length
    ? `<p class="muted small" style="margin:0 0 4px">${countText(cases, lossCount)} Cada partida conta uma vez, pelo momento que decidiu. Toque em uma causa para ver as partidas.</p>
      ${causes.map(cause => causeRow(cause, cases.length, largest)).join('')}${commonHtml(losses)}`
    : '<p class="small" style="margin:0">Para achar a causa de cada derrota, o motor precisa analisar a partida.</p>';
  return section('Por que você não venceu', `${content}${cases.length ? smallSampleWarning(cases.length, MIN_CASES, 'partida explicada', 'partidas explicadas') : ''}${pendingHtml(pending.length, lossCount)}`);
}

function countText(cases, lossCount) {
  const draws = cases.filter(({ game }) => resultOf(game) === Result.DRAW).length;
  const explained = cases.length - draws;
  const losses = explained === lossCount ? `Suas ${pluralize(lossCount, 'derrota')}` : `${explained} de ${pluralize(lossCount, 'derrota')}`;
  return `${losses}${draws ? ` e ${pluralize(draws, 'empate')} com posição ganha` : ''}.`;
}

function causeRow({ cause, cases, traits }, total, largest) {
  const { title, meaning, study } = CAUSE_TEXTS[cause];
  const trainable = cases.filter(({ mistake }) => mistake).length;
  return `<details class="gop gcause" data-keep="causa-${cause}"><summary><span class="gop-n"><b>${title}</b><span class="tbar"><i style="width:${(cases.length / largest) * 100}%"></i></span></span><span class="gcause-n"><b>${cases.length}</b> de ${total}</span></summary>
    <div class="gop-in"><p>${meaning}</p>${traitsList(repeatedTraits(traits, cause))}<div class="gcase"><b>O que estudar:</b> ${study}</div>
      ${trainable ? `<div class="row" style="margin-top:10px">${smallButton(`data-ocause="${cause}"`, `Treinar ${pluralize(trainable, 'posição', 'posições')}`, 'primary')}</div>` : ''}
      <ul class="tlines">${cases.slice(0, VISIBLE_CASES).map(caseItem).join('')}</ul>
      ${cases.length > VISIBLE_CASES ? `<details data-keep="mais-${cause}"><summary class="gmoreop">Outras ${cases.length - VISIBLE_CASES}</summary><ul class="tlines">${cases.slice(VISIBLE_CASES).map(caseItem).join('')}</ul></details>` : ''}</div></details>`;
}

function caseItem(moment) {
  const { game, ply } = moment;
  const color = lowerColorName(game.color);
  return `<li><div><b>${escapeHtml(opponentName(game))}</b> <span class="muted small">${RESULT_LETTERS[resultOf(game)]} · ${color} · ${dateText(game)}</span><br><span class="small">${momentText(moment)}</span></div><div class="tl-btns">${smallButton(`data-omoment="${game.id}:${ply}"`, 'Ver')}</div></li>`;
}

function momentText({ game, mistake, missedWin, finalEvaluation, isLowOnTime, isStalemate }) {
  const wasWinning = missedWin ? `${peakText(missedWin)} ` : '';
  if (isStalemate) return `${wasWinning}O rei dele ficou sem lances: afogamento.`;
  if (!mistake) return `${wasWinning}${game.end === Ending.TIME ? `O tempo acabou no lance ${Math.ceil(game.sans.length / 2)}, com ${formatEvaluation(finalEvaluation)}.` : `A partida terminou com ${formatEvaluation(finalEvaluation)}.`}`;
  const clock = isLowOnTime ? ', com pouco tempo no relógio' : '';
  return `${wasWinning}${missedWin ? 'A vantagem escapou' : 'A partida virou'} em <b>${numberedMove(mistake.ply, mistake.san)}</b>: de ${formatEvaluation(mistake.b)} para ${formatEvaluation(mistake.a)}${clock}.`;
}

const traitsList = traits => (traits.length ? `<ul class="gfacts">${traits.map(text => `<li>${capitalize(text)}.</li>`).join('')}</ul>` : '');

function commonHtml({ common, cases }) {
  const traits = traitsList(repeatedTraits(common));
  return traits ? `<p class="small" style="margin:14px 0 0"><b>O que se repete nessas ${cases.length} partidas</b></p>${traits}` : '';
}

function pendingHtml(pendingCount, lossCount) {
  if (analysisRun) return runningHtml();
  if (!pendingCount) return '';
  const next = Math.min(ANALYSIS_BATCH, pendingCount);
  return `<div class="gcase gpend"><p><b>${pendingCount} de ${pluralize(lossCount, 'derrota')}</b> ainda sem análise. Com elas, a resposta fica mais confiável.</p>${smallButton('data-olosses', `Analisar ${next === pendingCount ? pluralize(next, 'derrota') : `${next} derrotas`}`, 'primary')}</div>`;
}
