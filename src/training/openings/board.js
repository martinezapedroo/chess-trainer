import { ArrowColor, renderArrows } from '../../board/arrows.js';
import { renderBoard, squaresOfMove, targetsOf } from '../../board/board-renderer.js';
import { enableMoveInput } from '../../board/move-input.js';
import { byId } from '../../shared/dom.js';
import { gameFromSans } from '../../shared/position.js';
import { updateStepButtons } from '../../shell/training-controls.js';
import { HintLevel, Phase, canPlay, canStep, expectedMove, session, tryUserMove } from './session.js';

export const STEP_BUTTONS = { back: 'tback', forward: 'tfwd' };
const boardElement = byId('tboard');
const arrowsElement = byId('tarrows');

export const isReviewing = () => session.reviewedPly !== null;

export function renderTrainingBoard() {
  const { game, lastMove } = shownPosition();
  const expected = isReviewing() ? null : expectedMove();
  const helps = level => expected && (session.phase === Phase.LEARN || session.hintLevel >= level);
  renderBoard(boardElement, {
    game,
    flipped: session.isFlipped,
    highlights: {
      last: squaresOfMove(lastMove),
      sel: [session.selected],
      wrong: [session.wrongSquare],
      hintsq: [helps(HintLevel.PIECE) ? expected.from : null],
    },
    targets: targetsOf(game, session.selected),
  });
  const arrows = helps(HintLevel.ARROW) ? [{ from: expected.from, to: expected.to, color: ArrowColor.OWN }] : [];
  renderArrows(arrowsElement, arrows, session.isFlipped);
  updateStepButtons(STEP_BUTTONS, canStep);
}

function shownPosition() {
  if (!isReviewing()) return session;
  const game = gameFromSans(session.moves.slice(0, session.reviewedPly));
  return { game, lastMove: game.history({ verbose: true }).pop() };
}

/** onReturn: o usuário tocou no tabuleiro enquanto revia a linha. */
export function enableTrainingBoard(onReturn) {
  const select = square => {
    session.selected = square;
    renderTrainingBoard();
  };
  enableMoveInput(boardElement, {
    canPress: square => Boolean(square) && !isReviewing() && canPlay(),
    getSelected: () => session.selected,
    isMovable: square => session.game.get(square)?.color === session.game.turn(),
    select,
    deselect: () => select(null),
    redraw: renderTrainingBoard,
    tryMove: tryUserMove,
  });
  boardElement.addEventListener('pointerdown', () => { if (isReviewing()) onReturn(); });
}
