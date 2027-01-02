import { ANALYSIS_BATCH } from '../game-library.js';
import { Trend } from '../statistics/evolution.js';
import { formatNumber, formatPercent, section, smallButton } from './html.js';

const TREND_BADGES = {
  [Trend.BETTER]: { className: 'm', label: 'Melhorou' },
  [Trend.SAME]: { className: 'n', label: 'Parecido' },
  [Trend.WORSE]: { className: 'gdown', label: 'Piorou' },
};

export const analyzeMoreButton = heldBackCount =>
  smallButton('data-omore', `Analisar mais ${Math.min(ANALYSIS_BATCH, heldBackCount)}`, 'soft');

export function evolutionSection({ evolution }, heldBackCount) {
  const hasUnclear = [...evolution.shares, ...evolution.rates].some(({ trend }) => trend === Trend.SAME);
  return section('Sua evolução', `${resultsHtml(evolution)}
    ${mistakesHtml(evolution, heldBackCount)}
    ${hasUnclear ? '<p class="muted small" style="margin:8px 0 0">“Parecido”: a diferença é pequena e pode ser acaso.</p>' : ''}`);
}

function resultsHtml({ resultsPerHalf: count, shares }) {
  if (!count) return '<p class="small" style="margin:0">Com 16 partidas ou mais deste ritmo, aparece aqui a comparação dos resultados.</p>';
  return `<p class="muted small" style="margin:0">Aproveitamento: as ${count} partidas mais recentes contra as ${count} anteriores.</p>${rowsHtml(shares, formatPercent)}`;
}

function mistakesHtml({ analyzedPerHalf: count, analyzedTotal, isFair, rates }, heldBackCount) {
  if (!isFair) {
    return `<p class="small" style="margin:10px 0 0">Para comparar os erros, falta analisar as vitórias: por enquanto o motor viu quase só derrotas.</p>${heldBackCount ? `<div class="row">${analyzeMoreButton(heldBackCount)}</div>` : ''}`;
  }
  if (!count) {
    return `<p class="small" style="margin:10px 0 0">Para comparar os erros, são necessárias 16 partidas analisadas; você tem ${analyzedTotal}.</p>${heldBackCount ? `<div class="row">${analyzeMoreButton(heldBackCount)}</div>` : ''}`;
  }
  return `<p class="muted small" style="margin:12px 0 0">Erros por partida: as ${count} analisadas mais recentes contra as ${count} anteriores.</p>${rowsHtml(rates, value => formatNumber(value, 1)) || '<p class="small">Quase nenhum erro importante nos dois períodos.</p>'}`;
}

const rowsHtml = (rows, format) => rows.map(({ name, now, before, trend }) => {
  const { className, label } = TREND_BADGES[trend];
  return `<div class="gevo"><span>${name}</span><span>${format(before)} → <b>${format(now)}</b></span><span class="tbadge ${className}">${label}</span></div>`;
}).join('');
