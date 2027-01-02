import { signOf } from '../../shared/evaluation.js';
import { byId } from '../../shared/dom.js';
import { dateText } from '../game-text.js';
import { indexAt, showChartTooltip } from '../panels/advantage-chart.js';
import { section } from './html.js';

const MIN_POINTS = 5;
const MIN_PADDING = 10;
const PADDING_SHARE = 0.12;
const CHART_WIDTH = 1000;
const TOOLTIP_MARGIN = 14;

export function ratingSection({ ratings }) {
  if (ratings.length < MIN_POINTS) return '';
  const values = ratings.map(({ rating }) => rating);
  const first = values[0];
  const last = values[values.length - 1];
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const difference = last - first;
  return section('Seu rating', `<div class="gchart" id="orate" role="img" aria-label="Rating de ${first} a ${last} em ${values.length} partidas; menor ${lowest}, maior ${highest}"><svg viewBox="0 0 ${CHART_WIDTH} 100" preserveAspectRatio="none"><polyline points="${chartPoints(values, lowest, highest)}" fill="none" stroke="#1d6b4b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><span class="tip" hidden></span></div>
    <p class="small" style="margin:6px 0 0">De ${first} para <b>${last}</b> em ${values.length} partidas (${difference ? signOf(difference) + Math.abs(difference) : 'igual'}). Menor: ${lowest}. Maior: ${highest}.</p>`);
}

function chartPoints(values, lowest, highest) {
  const padding = Math.max(MIN_PADDING, (highest - lowest) * PADDING_SHARE);
  const heightOf = value => 100 - ((value - lowest + padding) / (highest - lowest + 2 * padding)) * 100;
  return values.map((value, index) =>
    `${((index / (values.length - 1)) * CHART_WIDTH).toFixed(1)},${heightOf(value).toFixed(1)}`).join(' ');
}

export function bindRatingChart({ ratings }) {
  const chart = byId('orate');
  if (!chart) return;
  const tooltip = chart.querySelector('.tip');
  const lastIndex = ratings.length - 1;
  const showPoint = event => {
    const index = indexAt(chart, event, lastIndex);
    const { rating, game } = ratings[index];
    showChartTooltip(tooltip, [rating, dateText(game)].filter(Boolean).join(' · '), index / lastIndex, TOOLTIP_MARGIN);
  };
  chart.onpointermove = showPoint;
  chart.onpointerdown = showPoint;
  chart.onpointerleave = () => { tooltip.hidden = true; };
}
