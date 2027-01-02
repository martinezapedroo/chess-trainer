import { findSquare } from './board-renderer.js';

const DRAG_THRESHOLD_PX = 4;

/**
 * Jogar tocando em duas casas ou arrastando a peça.
 *
 * handlers: {
 *   canPress(square)      decide se o toque vale; square é null fora das casas
 *   getSelected()         casa selecionada ou null
 *   isMovable(square)     há ali uma peça que o usuário pode mover?
 *   select(square), deselect(), redraw()
 *   tryMove(from, to)     joga e devolve true, ou devolve false se não houver esse lance
 * }
 * liftOnPress: esmaece a peça já no toque, e não só quando ela começa a ser arrastada.
 */
export function enableMoveInput(boardElement, handlers, { liftOnPress = false } = {}) {
  let drag = null;

  boardElement.addEventListener('pointerdown', event => {
    const squareElement = event.target.closest('.sq');
    const square = squareElement && squareElement.dataset.sq;
    if (!handlers.canPress(square)) return;
    const selected = handlers.getSelected();
    if (selected && selected !== square && handlers.tryMove(selected, square)) return;
    if (!handlers.isMovable(square)) {
      handlers.deselect();
      return;
    }
    handlers.select(square);
    drag = startDrag(boardElement, square, event);
    drag.wasSelected = selected === square;
    if (liftOnPress) drag.piece.classList.add('lifted');
  });

  boardElement.addEventListener('pointermove', event => {
    if (drag) moveDrag(drag, event);
  });

  boardElement.addEventListener('pointerup', event => {
    if (!drag) return;
    const { from, wasSelected, moved } = finishDrag();
    const destination = squareAt(boardElement, event);
    if (moved && destination && destination !== from && handlers.tryMove(from, destination)) return;
    const isSecondTap = wasSelected && !moved;
    if (isSecondTap) handlers.deselect();
    else handlers.redraw();
  });

  boardElement.addEventListener('pointercancel', () => {
    if (!drag) return;
    finishDrag();
    handlers.redraw();
  });

  function finishDrag() {
    const finished = drag;
    drag = null;
    finished.ghost.remove();
    return finished;
  }
}

function startDrag(boardElement, square, event) {
  const squareElement = findSquare(boardElement, square);
  const piece = squareElement.querySelector('.pc');
  const size = squareElement.getBoundingClientRect().width;
  const ghost = piece.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.style.cssText = `width:${size}px;height:${size}px;font-size:${getComputedStyle(piece).fontSize};opacity:0`;
  document.body.appendChild(ghost);
  boardElement.setPointerCapture(event.pointerId);
  return { from: square, piece, ghost, size, moved: false, startX: event.clientX, startY: event.clientY };
}

function moveDrag(drag, { clientX, clientY }) {
  if (Math.hypot(clientX - drag.startX, clientY - drag.startY) > DRAG_THRESHOLD_PX) {
    drag.moved = true;
    drag.piece.classList.add('lifted');
  }
  drag.ghost.style.left = `${clientX - drag.size / 2}px`;
  drag.ghost.style.top = `${clientY - drag.size / 2}px`;
  drag.ghost.style.opacity = drag.moved ? 1 : 0;
}

function squareAt(boardElement, { clientX, clientY }) {
  const element = document.elementFromPoint(clientX, clientY);
  const squareElement = element && element.closest('.sq');
  return squareElement && boardElement.contains(squareElement) ? squareElement.dataset.sq : null;
}
