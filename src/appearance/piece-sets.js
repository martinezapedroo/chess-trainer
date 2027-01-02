import { PIECE_TYPE_BY_SYMBOL } from '../shared/pieces.js';

const PREVIEW_SELECTOR = '.look-pcs';
const loadedSets = new Set();
let drawingsHolder = null;

/** Baixa os desenhos uma única vez. Devolve false quando eles não puderam ser carregados. */
export async function loadPieceSet({ id, file }) {
  if (!file || loadedSets.has(id)) return true;
  try {
    const response = await fetch(file);
    const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
    prefixIds(svg, `${id}-`);
    holder().appendChild(document.importNode(svg, true));
    loadedSets.add(id);
    return true;
  } catch (error) {
    console.warn('desenho das peças', id, error);
    return false;
  }
}

export const isPieceSetLoaded = ({ id }) => loadedSets.has(id);

export const symbolOfPiece = element => (element.dataset.glyph || element.textContent || '').trim()[0];

export const isWhitePiece = element => element.classList.contains('pw');

export function drawPiece(element, setId) {
  const symbol = symbolOfPiece(element);
  const type = PIECE_TYPE_BY_SYMBOL[symbol];
  if (!type) return;
  const color = isWhitePiece(element) ? 'w' : 'b';
  element.dataset.glyph = symbol;
  element.dataset.pcset = setId;
  element.classList.add('svgpc');
  element.innerHTML = `<svg viewBox="0 0 40 40" aria-label=""><use href="#${setId}-${color}${type}"/></svg>`;
}

/** Troca os caracteres pelos desenhos do conjunto em todas as peças que ainda não os têm. */
export function drawPieces(root, pieceSet) {
  if (!pieceSet.file || !isPieceSetLoaded(pieceSet)) return;
  root.querySelectorAll(`.pc:not([data-pcset="${pieceSet.id}"])`).forEach(element => {
    if (!element.closest(PREVIEW_SELECTOR)) drawPiece(element, pieceSet.id);
  });
}

export function restoreSymbols(root) {
  root.querySelectorAll('.pc[data-pcset]').forEach(element => {
    if (element.closest(PREVIEW_SELECTOR)) return;
    element.textContent = `${element.dataset.glyph}\uFE0E`;
    element.classList.remove('svgpc');
    delete element.dataset.pcset;
  });
}

function holder() {
  if (drawingsHolder) return drawingsHolder;
  drawingsHolder = document.createElement('div');
  drawingsHolder.setAttribute('aria-hidden', 'true');
  drawingsHolder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.appendChild(drawingsHolder);
  return drawingsHolder;
}

/** Dois conjuntos podem usar os mesmos ids internos; o prefixo evita que um use o desenho do outro. */
function prefixIds(svg, prefix) {
  svg.querySelectorAll('[id]').forEach(element => { element.id = prefix + element.id; });
  svg.querySelectorAll('*').forEach(element => {
    [...element.attributes].forEach(({ name, value }) => {
      if (/url\(#/.test(value)) element.setAttribute(name, value.replace(/url\(#/g, `url(#${prefix}`));
      const isInternalLink = /^(xlink:)?href$/.test(name) && value.startsWith('#');
      if (isInternalLink) element.setAttribute(name, `#${prefix}${value.slice(1)}`);
    });
  });
}
