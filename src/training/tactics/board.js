import { Chess } from '../../chess/chess.js';
import { ArrowColor, renderArrows } from '../../board/arrows.js';
import { renderBoard, squaresOfMove, targetsOf } from '../../board/board-renderer.js';
import { enableMoveInput } from '../../board/move-input.js';
import { byId } from '../../shared/dom.js';
import { uciToMoveInput } from '../../shared/position.js';
import { updateStepButtons } from '../../shell/training-controls.js';
import { Stage, canStep, isSolving, mainLine, session, step, tryUserMove } from './session.js';

export const STEP_BUTTONS = { back: 'pvolta', forward: 'pavanca' };
const boardElement = byId('pboard');
const arrowsElement = byId('parrows');

export function renderTacticsBoard() {
  const { puzzle, isPeeking, selected } = session;
  const game = isPeeking ? new Chess(puzzle.fen) : session.game || new Chess();
  const showsHint = isSolving() && !isPeeking && session.hints > 0;
  renderBoard(boardElement, {
    game,
    flipped: session.isFlipped,
    highlights: {
      last: isPeeking ? [] : squaresOfMove(session.lastMove),
      sel: [selected],
      wrong: [session.wrongSquare],
      hintsq: [showsHint ? mainLine(puzzle).uci.slice(0, 2) : null],
    },
    targets: targetsOf(game, selected),
  });
  const arrow = currentArrow(game);
  renderArrows(arrowsElement, arrow ? [arrow] : [], session.isFlipped);
  updateStepButtons(STEP_BUTTONS, canStep);
}

/** A resposta que pune o erro ou, ao rever, o próximo lance. */
function currentArrow(game) {
  const { stage, reply, shownLine, isPeeking, puzzle } = session;
  if (stage === Stage.REJECTED && reply) return { from: reply.from, to: reply.to, color: ArrowColor.PUNISHMENT };
  if (isPeeking || shownLine?.position < 0) return { ...uciToMoveInput(puzzle.last), color: ArrowColor.OPPONENT };
  const nextSan = shownLine?.sans[shownLine.position];
  if (!nextSan) return null;
  const { from, to, color } = new Chess(game.fen()).move(nextSan);
  return { from, to, color: color === session.color ? ArrowColor.OWN : ArrowColor.OPPONENT };
}

export function enableTacticsBoard() {
  const select = square => {
    session.selected = square;
    renderTacticsBoard();
  };
  enableMoveInput(boardElement, {
    canPress: square => Boolean(square) && isSolving() && !session.isPeeking,
    getSelected: () => session.selected,
    isMovable: square => session.game.get(square)?.color === session.color,
    select,
    deselect: () => select(null),
    redraw: renderTacticsBoard,
    tryMove: tryUserMove,
  });
  // tocar no tabuleiro volta à posição atual
  boardElement.addEventListener('pointerdown', () => { if (session.isPeeking) step(1); });
}
