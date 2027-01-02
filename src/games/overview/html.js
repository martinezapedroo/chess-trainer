import { Result } from '../categories.js';

/** Pedaços de HTML comuns às seções do relatório geral. */

export const section = (title, body) => `<h4 class="sec">${title}</h4>${body}`;
export const smallButton = (attribute, label, kind = '') => `<button class="btn sm ${kind}" ${attribute}>${label}</button>`;

export const formatNumber = (value, decimals = 0) => value.toFixed(decimals).replace('.', ',');
export const formatPercent = value => `${Math.round(value)}%`;
export const formatScore = ({ wins, draws, losses }) => `${wins}V ${draws}E ${losses}D`;

export const meter = (name, value, maximum, text) =>
  `<div class="gmeter"><span>${name}</span><span class="tbar"><i style="width:${maximum ? (value / maximum) * 100 : 0}%"></i></span><span>${text}</span></div>`;

/** Barra com a proporção de vitórias, empates e derrotas. */
export function resultBar({ total, wins, draws, losses }) {
  if (!total) return '';
  const parts = [[Result.WIN, wins], [Result.DRAW, draws], [Result.LOSS, losses]].filter(([, count]) => count);
  return `<span class="gwdl" aria-hidden="true">${parts.map(([kind, count]) => `<i class="${kind}" style="flex:${count}"></i>`).join('')}</span>`;
}

export function smallSampleWarning(count, minimum, singular, plural) {
  if (count >= minimum) return '';
  return `<p class="gfew">Amostra pequena: ${count || 'nenhuma'} ${count > 1 ? plural : singular}. Leia como pista, não como conclusão.</p>`;
}
