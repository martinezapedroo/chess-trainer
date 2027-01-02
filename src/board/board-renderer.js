import { isLightSquare, squareCoordinates, squaresInViewOrder } from '../shared/squares.js';
import { pieceClass, pieceSymbol } from '../shared/pieces.js';

/**
 * Desenha a posição no elemento do tabuleiro.
 * highlights: { classeCss: [casas] }; casas nulas são ignoradas.
 * targets: Map(casa → classe do ponto) com os destinos da peça selecionada.
 */
export function renderBoard(boardElement, { game, flipped = false, highlights = {}, targets = new Map() }) {
  const classesBySquare = groupClassesBySquare(highlights);
  const squares = squaresInViewOrder(flipped).map((square, index) => {
    const element = createSquare(square, classesBySquare.get(square));
    const piece = game.get(square);
    if (piece) element.appendChild(createPiece(piece));
    if (targets.has(square)) element.appendChild(createTargetDot(Boolean(piece), targets.get(square)));
    appendCoordinates(element, square, index);
    return element;
  });
  boardElement.replaceChildren(...squares);
}

export const targetsOf = (game, square) =>
  new Map(square ? game.moves({ square, verbose: true }).map(move => [move.to, '']) : []);

export const squaresOfMove = move => (move ? [move.from, move.to] : []);

export const findSquare = (boardElement, square) => boardElement.querySelector(`.sq[data-sq="${square}"]`);

function groupClassesBySquare(highlights) {
  const classes = new Map();
  Object.entries(highlights).forEach(([className, squares]) => {
    squares.filter(Boolean).forEach(square => classes.set(square, [...(classes.get(square) || []), className]));
  });
  return classes;
}

function createSquare(square, extraClasses = []) {
  const element = document.createElement('div');
  element.className = ['sq', isLightSquare(square) ? 'light' : 'dark', ...extraClasses].join(' ');
  element.dataset.sq = square;
  return element;
}

function createPiece({ type, color }) {
  const element = document.createElement('span');
  element.className = pieceClass(color);
  element.textContent = pieceSymbol(type);
  return element;
}

function createTargetDot(isCapture, quality) {
  const element = document.createElement('i');
  element.className = ['dot', isCapture && 'cap', quality].filter(Boolean).join(' ');
  return element;
}

function appendCoordinates(element, square, index) {
  const [, rank] = squareCoordinates(square);
  const isFirstColumn = index % 8 === 0;
  const isLastRow = index >= 56;
  if (isFirstColumn) element.appendChild(createCoordinate('rk', rank));
  if (isLastRow) element.appendChild(createCoordinate('fl', square[0]));
}

function createCoordinate(kind, text) {
  const element = document.createElement('b');
  element.className = `crd ${kind}`;
  element.textContent = text;
  return element;
}
