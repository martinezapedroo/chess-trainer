import { scoreToCentipawns, winChance } from '../shared/evaluation.js';

const BOOK_ICON = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/></svg>';
const text = symbol => `<text x="12" y="17.6" text-anchor="middle">${symbol}</text>`;

/** Os códigos (k) ficam gravados na partida salva. badge: desenho do selo na casa do lance. */
export const GRADES = {
  book: {
    name: 'Teoria', symbol: BOOK_ICON, css: 'c-book',
    badge: '<path d="M12 7.6C10.4 6.5 8.2 6 5.4 6v11c2.8 0 5 .5 6.6 1.6C13.6 17.5 15.8 17 18.6 17V6c-2.8 0-5 .5-6.6 1.6zM12 7.6v11" fill="none" stroke="#fff" stroke-width="2.1" stroke-linejoin="round"/>',
  },
  best: {
    name: 'Melhor lance', symbol: '★', css: 'c-best',
    badge: '<path d="M12 4.3l2.35 4.9 5.35.7-3.9 3.75.95 5.350L12 16.4 7.25 19l.95-5.350L4.3 9.9l5.35-.7z" fill="#fff"/>',
  },
  exc: {
    name: 'Excelente', symbol: '!', css: 'c-exc',
    badge: '<path d="M5 11h2.9v7.5H5zM9.2 11l3-6.3c1.5 0 2.3 1 2.1 2.5l-.4 2.5h3.9c1 0 1.7.9 1.5 1.9l-1.1 5.4c-.2.9-.9 1.5-1.8 1.5H9.2z" fill="#fff"/>',
  },
  good: {
    name: 'Bom', symbol: '✓', css: 'c-good',
    badge: '<path d="M6.2 12.6l3.9 3.9 7.7-8.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  inacc: { name: 'Imprecisão', symbol: '?!', css: 'c-inacc', badge: text('?!') },
  mist: { name: 'Erro', symbol: '?', css: 'c-mist', badge: text('?') },
  blund: { name: 'Capivarada', symbol: '??', css: 'c-blund', badge: text('??') },
};

export const MISTAKE_GRADES = ['inacc', 'mist', 'blund'];
export const isMistake = gradeId => MISTAKE_GRADES.includes(gradeId);

export const gradeBadgeSvg = gradeId => `<svg viewBox="0 0 24 24" aria-hidden="true">${GRADES[gradeId].badge}</svg>`;

const LOSS_LIMITS = [['exc', 2], ['good', 7], ['inacc', 14], ['mist', 25], ['blund', Infinity]];

/** Classifica o lance pela queda na chance de pontuar de quem jogou. */
export function gradeMove({ before, after, color, playedUci, bestUci }) {
  const change = winChance(scoreToCentipawns(before)) - winChance(scoreToCentipawns(after));
  const loss = color === 'w' ? change : -change;
  const gradeId = playedUci === bestUci ? 'best' : LOSS_LIMITS.find(([, limit]) => loss < limit)[0];
  return { k: gradeId, loss: Math.max(0, loss), acc: moveAccuracy(Math.max(0, loss)) };
}

/** Precisão do lance, com a fórmula usada pelo Lichess. */
const moveAccuracy = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
