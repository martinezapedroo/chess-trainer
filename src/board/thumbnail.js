import { pieceClass, pieceSymbol } from '../shared/pieces.js';

/** Miniatura de uma posição, para as listas. */
export function boardThumbnail(fen, flipped = false) {
  const pieces = expandPlacement(fen.split(' ')[0]);
  if (flipped) pieces.reverse();
  return `<span class="thumb" aria-hidden="true">${pieces.map(squareHtml).join('')}</span>`;
}

const expandPlacement = placement =>
  [...placement.replace(/\//g, '').replace(/\d/g, count => ' '.repeat(Number(count)))];

function squareHtml(letter, index) {
  const isDark = (Math.floor(index / 8) + (index % 8)) % 2 === 1;
  return `<i${isDark ? ' class="d"' : ''}>${letter === ' ' ? '' : pieceHtml(letter)}</i>`;
}

function pieceHtml(letter) {
  const type = letter.toLowerCase();
  return `<span class="${pieceClass(letter === type ? 'b' : 'w')}">${pieceSymbol(type)}</span>`;
}
