import { Chess } from '../chess/chess.js';
import { ArrowColor, renderArrows } from '../board/arrows.js';
import { renderBoard, squaresOfMove, targetsOf } from '../board/board-renderer.js';
import { enableMoveInput } from '../board/move-input.js';
import { byId } from '../shared/dom.js';
import { uciToMoveInput } from '../shared/position.js';
import { updateStepButtons } from '../shell/training-controls.js';
import { canStep } from './navigation.js';
import { View, screen, shownPosition } from './screen.js';
import {
  Stage, canPlay, exercise, isAtTurnPosition, returnToTurnPosition, targetMove, tryUserMove,
} from './training/sequence-training.js';

export const STEP_BUTTONS = { back: 'gvolta', forward: 'gavanca' };
const boardElement = byId('gboard');
const arrowsElement = byId('garrows');

const ARROWS_BY_VIEW = {
  [View.HOME]: () => comparisonArrows(screen.featuredMistake),
  [View.REPORT]: () => comparisonArrows(screen.game.r.errs.find(({ ply }) => ply === screen.shownIndex + 1)),
  [View.TRAINING]: () => (canPlay() && exercise.hintLevel > 1
    ? [{ ...uciToMoveInput(exercise.target.uci), color: ArrowColor.OWN }] : []),
};

export function renderGamesBoard() {
  const isTraining = screen.view === View.TRAINING;
  const shown = (isTraining && exercise.tentativePosition) || shownPosition();
  const game = new Chess(shown?.fen);
  renderBoard(boardElement, {
    game,
    flipped: screen.isFlipped,
    highlights: {
      last: squaresOfMove(shown?.last),
      ...(isTraining ? trainingHighlights() : {}),
    },
    targets: targetsOf(game, canPlay() ? exercise.selected : null),
  });
  renderArrows(arrowsElement, ARROWS_BY_VIEW[screen.view]?.() ?? [], screen.isFlipped);
  updateStepButtons(STEP_BUTTONS, canStep);
}

const trainingHighlights = () => ({
  sel: [exercise.selected],
  wrong: [exercise.wrongSquare],
  hintsq: [canPlay() && exercise.hintLevel ? targetMove().from : null],
});

/** Antes de um erro: o lance da partida em vermelho e o melhor em verde. */
function comparisonArrows(mistake) {
  if (!mistake) return [];
  const { from, to } = new Chess(shownPosition().fen).move(mistake.san);
  return [{ from, to, color: ArrowColor.MISTAKE }, { ...uciToMoveInput(mistake.bu), color: ArrowColor.OWN }];
}

export function enableGamesBoard() {
  const select = square => {
    exercise.selected = square;
    renderGamesBoard();
  };
  enableMoveInput(boardElement, {
    canPress: square => Boolean(square) && canPlay(),
    getSelected: () => exercise.selected,
    isMovable: square => new Chess(shownPosition().fen).get(square)?.color === exercise.color,
    select,
    deselect: () => select(null),
    redraw: renderGamesBoard,
    tryMove: tryUserMove,
  });
  // tocar no tabuleiro volta à posição do exercício
  boardElement.addEventListener('pointerdown', () => {
    if (screen.view === View.TRAINING && exercise.stage === Stage.PLAYING && !isAtTurnPosition()) returnToTurnPosition();
  });
}
