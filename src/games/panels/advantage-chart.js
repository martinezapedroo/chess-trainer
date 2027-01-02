import { byId } from '../../shared/dom.js';
import { formatEvaluation, winChance } from '../../shared/evaluation.js';
import { plyLabel } from '../../shared/notation.js';
import { importantMistakes } from '../categories.js';
import { goToPly } from '../navigation.js';

const CHART_WIDTH = 1000;
const HEIGHT_RATIO = 1.1; // o SVG tem 100 de altura e aparece com 110 px
const TOOLTIP_MARGIN = 12;

const heightOf = centipawns => 100 - winChance(centipawns);

/** Chance de vencer ao longo da partida, com os erros marcados. */
export function advantageChartHtml({ r: report }) {
  const lastPly = report.ev.length - 1;
  const points = report.ev
    .map((evaluation, ply) => `${((ply / lastPly) * CHART_WIDTH).toFixed(1)},${heightOf(evaluation).toFixed(1)}`).join(' ');
  const dots = importantMistakes({ r: report }).map(({ ply }) =>
    `<i style="position:absolute;left:${(ply / lastPly) * 100}%;top:${heightOf(report.ev[ply]) * HEIGHT_RATIO}px;width:10px;height:10px;margin:-5px;border-radius:50%;background:#c0503f;box-shadow:0 0 0 2px var(--soft)"></i>`).join('');
  return `<div class="gchart" id="gchart" aria-hidden="true"><svg viewBox="0 0 ${CHART_WIDTH} 100" preserveAspectRatio="none"><polygon points="0,50 ${points} ${CHART_WIDTH},50" fill="#1d6b4b" opacity=".12"/><line x1="0" x2="${CHART_WIDTH}" y1="50" y2="50" stroke="#c9d2ca" vector-effect="non-scaling-stroke"/><polyline points="${points}" fill="none" stroke="#1d6b4b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${dots}<i id="gcur" style="position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--ink);opacity:.45"></i><span class="tip" id="gtip" hidden></span></div>
      <div class="gchart-l"><span>Linha acima do meio: você melhor</span><span style="white-space:nowrap"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#c0503f;margin-right:5px"></i>seus erros</span></div>`;
}

export function bindAdvantageChart({ sans, r: report }) {
  const chart = byId('gchart');
  const tooltip = byId('gtip');
  const plyAt = event => indexAt(chart, event, sans.length);
  chart.onpointermove = event => {
    if (event.pointerType === 'touch') return;
    const ply = plyAt(event);
    const text = `${ply ? plyLabel(ply) + sans[ply - 1] : 'Início'} · ${formatEvaluation(report.ev[ply])}`;
    showChartTooltip(tooltip, text, ply / sans.length, TOOLTIP_MARGIN);
  };
  chart.onpointerleave = () => { tooltip.hidden = true; };
  chart.onclick = event => goToPly(plyAt(event));
}

export const markChartPosition = share => { byId('gcur').style.left = `${share * 100}%`; };

/** Ponto do gráfico mais perto do ponteiro, de 0 a lastIndex. */
export function indexAt(chart, { clientX }, lastIndex) {
  const { left, width } = chart.getBoundingClientRect();
  return Math.max(0, Math.min(lastIndex, Math.round(((clientX - left) / width) * lastIndex)));
}

/** margin: distância mínima das bordas, em %, para o texto não sair do gráfico. */
export function showChartTooltip(tooltip, text, share, margin) {
  tooltip.hidden = false;
  tooltip.textContent = text;
  tooltip.style.left = `${Math.max(margin, Math.min(100 - margin, share * 100))}%`;
}
