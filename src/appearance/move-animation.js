import { findSquare } from '../board/board-renderer.js';
import { appearance } from './preferences.js';
import { isWhitePiece, symbolOfPiece } from './piece-sets.js';
import { playMoveSound, prepareAudio } from './sounds.js';

const DRAG_THRESHOLD_PX = 4;
const AFTER_DRAG_MS = 250;
const ANIMATION_LIMIT_MS = 320;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lastDragEnd = 0;

/** Toca o som e desliza a peça sempre que o tabuleiro muda por causa de um lance. */
export function animateMoves(boardElement, { beforeAnimation }) {
  let previous = readPieces(boardElement);
  new MutationObserver(() => {
    const current = readPieces(boardElement);
    showChange(boardElement, previous, current, beforeAnimation);
    previous = current;
  }).observe(boardElement, { childList: true, subtree: true });
}

/** Quem arrastou a peça já a viu andar: a animação é dispensada logo depois de um arraste. */
export function watchDragging() {
  let pressedAt = null;
  let isDragging = false;
  document.addEventListener('pointerdown', ({ clientX, clientY }) => {
    pressedAt = { clientX, clientY };
    isDragging = false;
    if (appearance.isSoundOn) prepareAudio();
  }, true);
  document.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (pressedAt && Math.hypot(clientX - pressedAt.clientX, clientY - pressedAt.clientY) > DRAG_THRESHOLD_PX) isDragging = true;
  }, true);
  document.addEventListener('pointerup', () => {
    if (isDragging) lastDragEnd = performance.now();
    pressedAt = null;
    isDragging = false;
  }, true);
}

function readPieces(boardElement) {
  const pieces = new Map();
  boardElement.querySelectorAll('.sq').forEach(square => {
    const piece = square.querySelector('.pc');
    if (piece) pieces.set(square.dataset.sq, { isWhite: isWhitePiece(piece), symbol: symbolOfPiece(piece) });
  });
  return pieces;
}

const isSamePiece = (one, other) => Boolean(one && other) && one.isWhite === other.isWhite && one.symbol === other.symbol;

const piecesOnlyIn = (pieces, others) =>
  [...pieces].filter(([square, piece]) => !isSamePiece(piece, others.get(square))).map(([square, piece]) => ({ square, piece }));

function showChange(boardElement, previous, current, beforeAnimation) {
  const left = piecesOnlyIn(previous, current);
  const arrived = piecesOnlyIn(current, previous);
  const looksLikeMove = arrived.length >= 1 && arrived.length <= 2 && left.length <= 4; // girar ou reiniciar muda mais casas
  if (!looksLikeMove) return;
  playMoveSound(current.size < previous.size);
  if (!appearance.isAnimationOn || reducedMotion.matches || performance.now() - lastDragEnd < AFTER_DRAG_MS) return;
  document.querySelectorAll('.fly').forEach(element => element.remove());
  beforeAnimation(boardElement);
  arrived.forEach(arrival => {
    const origin = findOrigin(arrival, left, arrived.length === 1);
    if (origin) slide(findSquare(boardElement, origin.square), findSquare(boardElement, arrival.square));
  });
}

function findOrigin({ square, piece }, left, allowPromotion) {
  const candidates = left.filter(each => each.square !== square);
  const samePiece = candidates.find(each => isSamePiece(each.piece, piece));
  if (samePiece || !allowPromotion) return samePiece;
  return candidates.find(each => each.piece.isWhite === piece.isWhite);
}

function slide(fromSquare, toSquare) {
  const piece = toSquare && toSquare.querySelector('.pc');
  if (!fromSquare || !piece) return;
  const from = fromSquare.getBoundingClientRect();
  const to = toSquare.getBoundingClientRect();
  const box = piece.getBoundingClientRect();
  const flying = piece.cloneNode(true);
  flying.classList.add('ghost', 'fly');
  flying.style.cssText = `position:fixed;left:${from.left + box.left - to.left}px;top:${from.top + box.top - to.top}px;width:${box.width}px;height:${box.height}px;font-size:${getComputedStyle(piece).fontSize};margin:0`;
  document.body.appendChild(flying);
  piece.style.visibility = 'hidden';
  flying.getBoundingClientRect(); // fixa a posição inicial antes de ligar a transição
  flying.style.transition = 'transform .2s cubic-bezier(.25,.8,.35,1)';
  flying.style.transform = `translate(${to.left - from.left}px,${to.top - from.top}px)`;
  const land = () => {
    flying.remove();
    piece.style.visibility = '';
  };
  flying.addEventListener('transitionend', land, { once: true });
  setTimeout(land, ANIMATION_LIMIT_MS);
}
