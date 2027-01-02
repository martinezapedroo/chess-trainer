import { squareCoordinates } from '../shared/squares.js';

/** styles/appearance.css troca estas cores conforme o tabuleiro escolhido. */
export const ArrowColor = Object.freeze({
  OWN: '#3f8f5f',
  OPPONENT: '#4a7fb5',
  ENGINE: '#c8642a',
  HOVER: '#e8a33d',
  PUNISHMENT: '#b5443a',
  MISTAKE: '#c0503f',
});

const TAIL_GAP = 0.25;
const HEAD_LENGTH = 0.42;
const HEAD_HALF_WIDTH = 0.26;
const TIP_GAP = 0.08;

/** arrows: [{ from, to, color, width, opacity }]; uma casa mede 1 unidade do SVG. */
export function renderArrows(svgElement, arrows, flipped) {
  svgElement.innerHTML = arrows.map(arrow => arrowSvg(arrow, flipped)).join('');
}

function squareCenter(square, flipped) {
  const [fileIndex, rank] = squareCoordinates(square);
  return flipped ? [7 - fileIndex + 0.5, rank - 1 + 0.5] : [fileIndex + 0.5, 8 - rank + 0.5];
}

function arrowSvg({ from, to, color, width = 0.2, opacity = 0.85 }, flipped) {
  const [startX, startY] = squareCenter(from, flipped);
  const [endX, endY] = squareCenter(to, flipped);
  const length = Math.hypot(endX - startX, endY - startY);
  const unitX = (endX - startX) / length;
  const unitY = (endY - startY) / length;
  const neckX = endX - unitX * HEAD_LENGTH;
  const neckY = endY - unitY * HEAD_LENGTH;
  const head = [
    `${endX - unitX * TIP_GAP},${endY - unitY * TIP_GAP}`,
    `${neckX - unitY * HEAD_HALF_WIDTH},${neckY + unitX * HEAD_HALF_WIDTH}`,
    `${neckX + unitY * HEAD_HALF_WIDTH},${neckY - unitX * HEAD_HALF_WIDTH}`,
  ].join(' ');
  return `<g opacity="${opacity}"><line x1="${startX + unitX * TAIL_GAP}" y1="${startY + unitY * TAIL_GAP}" x2="${neckX}" y2="${neckY}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><polygon points="${head}" fill="${color}"/></g>`;
}
