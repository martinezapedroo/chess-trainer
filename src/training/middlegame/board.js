import { Chess } from '../../chess/chess.js';
import { ArrowColor, renderArrows } from '../../board/arrows.js';
import { renderBoard, squaresOfMove, targetsOf } from '../../board/board-renderer.js';
import { enableMoveInput } from '../../board/move-input.js';
import { byId } from '../../shared/dom.js';
import { updateStepButtons } from '../../shell/training-controls.js';
import { Stage, canPlay, canStep, currentGame, isAtCurrentPosition, planMove, returnToCurrentPosition, session, tryUserMove } from './session.js';

export const STEP_BUTTONS = { back: 'mvolta', forward: 'mavanca' };
const boardElement = byId('mboard');
const arrowsElement = byId('marrows');

export function renderMiddlegameBoard() {
  const shown = session.tentativePosition || session.positions[session.shownIndex];
  const game = new Chess(shown?.fen);
  const hint = canPlay() && session.hintLevel ? planMove() : null;
  renderBoard(boardElement, {
    game,
    flipped: session.isFlipped,
    highlights: {
      last: squaresOfMove(shown?.lastMove),
      sel: [session.selected],
      wrong: [session.wrongSquare],
      hintsq: [hint?.from],
    },
    targets: targetsOf(game, canPlay() ? session.selected : null),
  });
  const arrow = currentArrow(game, hint);
  renderArrows(arrowsElement, arrow ? [arrow] : [], session.isFlipped);
  updateStepButtons(STEP_BUTTONS, canStep);
}

/** Ao rever, o próximo lance; na segunda dica, o lance do plano. */
function currentArrow(game, hint) {
  const nextSan = session.tentativePosition ? null : session.sans[session.shownIndex];
  if (nextSan) {
    const { from, to, color } = game.move(nextSan);
    return { from, to, color: color === session.color ? ArrowColor.OWN : ArrowColor.OPPONENT };
  }
  return hint && session.hintLevel > 1 ? { from: hint.from, to: hint.to, color: ArrowColor.OWN } : null;
}

export function enableMiddlegameBoard() {
  const select = square => {
    session.selected = square;
    renderMiddlegameBoard();
  };
  enableMoveInput(boardElement, {
    canPress: square => Boolean(square) && canPlay(),
    getSelected: () => session.selected,
    isMovable: square => currentGame().get(square)?.color === session.color,
    select,
    deselect: () => select(null),
    redraw: renderMiddlegameBoard,
    tryMove: tryUserMove,
  });
  // tocar no tabuleiro volta à posição atual
  boardElement.addEventListener('pointerdown', () => {
    if (session.stage === Stage.PLAYING && !isAtCurrentPosition()) returnToCurrentPosition();
  });
}
