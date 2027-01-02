import { animateMoves, watchDragging } from './move-animation.js';
import { enableMoveGradesToggle } from './move-grades.js';
import { paletteById, pieceSetById } from './options.js';
import { createAppearancePanel, renderAppearancePanel } from './panel.js';
import { drawPieces, loadPieceSet, restoreSymbols } from './piece-sets.js';
import { appearance, onAppearanceLoaded } from './preferences.js';

const currentPieceSet = () => pieceSetById(appearance.pieceSetId);

export function startAppearance(boardElements) {
  drawPiecesAfterEachChange();
  createAppearancePanel(applyAppearance);
  onAppearanceLoaded(() => {
    applyAppearance();
    renderAppearancePanel();
  });
  watchDragging();
  boardElements.forEach(board => animateMoves(board, { beforeAnimation: element => drawPieces(element, currentPieceSet()) }));
  enableMoveGradesToggle();
  applyAppearance();
}

async function applyAppearance() {
  applyColors();
  const pieceSet = currentPieceSet();
  if (!pieceSet.file) {
    restoreSymbols(document.body);
    return;
  }
  if (!await loadPieceSet(pieceSet)) return;
  restoreSymbols(document.body);
  drawPieces(document.body, currentPieceSet());
}

function applyColors() {
  const { light, dark, arrows } = paletteById(appearance.paletteId);
  const variables = { '--light': light, '--dark': dark, '--ar-me': arrows.own, '--ar-opp': arrows.opponent, '--ar-eng': arrows.engine, '--ar-hov': arrows.hover };
  Object.entries(variables).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
}

function drawPiecesAfterEachChange() {
  let isScheduled = false;
  new MutationObserver(() => {
    if (isScheduled) return;
    isScheduled = true;
    requestAnimationFrame(() => {
      isScheduled = false;
      drawPieces(document.body, currentPieceSet());
    });
  }).observe(document.body, { childList: true, subtree: true });
}
