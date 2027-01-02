import { ArrowColor, renderArrows } from '../board/arrows.js';
import { findSquare, renderBoard, squaresOfMove } from '../board/board-renderer.js';
import { enableMoveInput } from '../board/move-input.js';
import { byId, onClick } from '../shared/dom.js';
import { pieceClass, pieceSymbol } from '../shared/pieces.js';
import { moveFromUci } from '../shared/position.js';
import { MoveQuality } from './analysis/move-scoring.js';
import { findKing } from './analysis/position-facts.js';
import { scoredMovesFrom } from './analysis/scored-moves.js';
import { analysis, isAnalysisOfCurrentPosition } from './engine/live-analysis.js';
import { playMove } from './game-session.js';
import { GRADES, gradeBadgeSvg } from './move-grading.js';
import { annotationOf, areHintsBlocked, colorOfPly, isOpponentThinking, isSecretGame, state } from './state.js';
import { view } from './view.js';

const GRADE_CLASSES = Object.values(GRADES).map(grade => grade.css);
const ENGINE_ARROW_DEPTH = 8;
const PROMOTION_PIECES = ['q', 'r', 'b', 'n'];
const boardElement = byId('board');
const arrowsElement = byId('arrows');

// ---------- posição ----------

export function renderPlayBoard() {
  const { game, selected } = state;
  renderBoard(boardElement, {
    game,
    flipped: state.isFlipped,
    highlights: {
      last: squaresOfMove(state.lastMove),
      sel: [selected],
      check: [game.inCheck() ? findKing(game, game.turn()) : null],
    },
    targets: selected ? targetsWithQuality(selected) : undefined,
  });
  renderGradeBadges();
  renderPlayArrows();
}

function targetsWithQuality(square) {
  const showsQuality = state.isPlanVisible && !areHintsBlocked();
  return new Map(scoredMovesFrom(square).map(({ move, quality }) => [move.to, showsQuality ? quality : MoveQuality.NEUTRAL]));
}

// ---------- selos dos lances ----------

let shownBadges = new Set();

/** Contra o oponente automático a resposta vem logo, então o selo do seu lance continua ao lado do dele. */
export function renderGradeBadges() {
  boardElement.querySelectorAll('.gb').forEach(badge => badge.remove());
  boardElement.querySelectorAll('.graded').forEach(square => square.classList.remove('graded', ...GRADE_CLASSES));
  shownBadges = new Set(movesWithBadge().map(addBadge));
}

function movesWithBadge() {
  const { ply, lastMove } = state;
  if (!ply || isSecretGame()) return [];
  const moves = [{ ply, move: lastMove, isLast: true }];
  const isReplyToMe = state.isOpponentAutomatic && ply > 1 && colorOfPly(ply) !== state.myColor;
  const myMove = isReplyToMe ? state.game.history({ verbose: true })[ply - 2] : null;
  if (myMove && myMove.to !== lastMove.to) moves.push({ ply: ply - 1, move: myMove, isLast: false });
  return moves.filter(each => annotationOf(each.ply));
}

function addBadge({ ply, move, isLast }) {
  const gradeId = annotationOf(ply).k;
  const { css, name } = GRADES[gradeId];
  const key = ply + move.san + gradeId;
  if (isLast) squaresOfMove(move).forEach(square => findSquare(boardElement, square).classList.add('graded', css));
  const badge = document.createElement('i');
  badge.className = `gb ${css}${shownBadges.has(key) ? '' : ' new'}`;
  badge.title = `${move.san}: ${name}`;
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', badge.title);
  badge.innerHTML = gradeBadgeSvg(gradeId);
  findSquare(boardElement, move.to).appendChild(badge);
  return key;
}

// ---------- setas ----------

const ArrowStyle = {
  MAIN_SUGGESTION: { width: 0.19, opacity: 0.85 },
  OTHER_SUGGESTION: { width: 0.13, opacity: 0.55 },
  ENGINE: { color: ArrowColor.ENGINE, width: 0.15, opacity: 0.8 },
  ENGINE_OVER_SUGGESTION: { color: ArrowColor.ENGINE, width: 0.09, opacity: 0.9 },
  HOVER: { color: ArrowColor.HOVER, width: 0.2, opacity: 0.95 },
};
let suggestedMoves = [];

/** Os lances da lista de sugestões que ganham seta, do principal para os outros. */
export const setSuggestedMoves = moves => { suggestedMoves = moves; };

export function setHoveredMove(move) {
  state.hoveredMove = move;
  renderPlayArrows();
}

export function renderPlayArrows() {
  const permanentArrows = state.areArrowsVisible ? [...suggestionArrows(), ...engineArrows()] : [];
  const hoverArrows = state.hoveredMove ? [{ ...squaresBetween(state.hoveredMove), ...ArrowStyle.HOVER }] : [];
  renderArrows(arrowsElement, [...permanentArrows, ...hoverArrows], state.isFlipped);
}

const squaresBetween = ({ from, to }) => ({ from, to });

function suggestionArrows() {
  return suggestedMoves.map((move, index) => ({
    ...squaresBetween(move),
    color: move.color === state.myColor ? ArrowColor.OWN : ArrowColor.OPPONENT,
    ...(index === 0 ? ArrowStyle.MAIN_SUGGESTION : ArrowStyle.OTHER_SUGGESTION),
  }));
}

function engineArrows() {
  const move = bestEngineMove();
  if (!move) return [];
  const [main] = suggestedMoves;
  const coversMain = main && main.from === move.from && main.to === move.to;
  return [{ ...squaresBetween(move), ...(coversMain ? ArrowStyle.ENGINE_OVER_SUGGESTION : ArrowStyle.ENGINE) }];
}

function bestEngineMove() {
  const isReliable = analysis.isOn && isAnalysisOfCurrentPosition()
    && analysis.current.lines.length && analysis.current.depth >= ENGINE_ARROW_DEPTH;
  if (!isReliable || areHintsBlocked() || state.isSuggestionListHidden) return null;
  return moveFromUci(analysis.current.fen, analysis.current.lines[0].pv[0]);
}

// ---------- jogar no tabuleiro ----------

export function enablePlayBoard() {
  const select = square => {
    state.selected = square;
    renderPlayBoard();
    view.panels();
  };
  enableMoveInput(boardElement, {
    canPress: square => Boolean(square) && !state.game.isGameOver(),
    getSelected: () => state.selected,
    isMovable: square => state.game.get(square)?.color === state.game.turn() && !isOpponentThinking(),
    select,
    deselect: () => select(null),
    redraw: renderPlayBoard,
    tryMove,
  }, { liftOnPress: true });
}

function tryMove(from, to) {
  const moves = state.game.moves({ square: from, verbose: true }).filter(move => move.to === to);
  if (!moves.length) return false;
  if (moves[0].promotion) askPromotion(from, to);
  else playMove({ from, to });
  return true;
}

function askPromotion(from, to) {
  const box = byId('promo');
  const buttons = PROMOTION_PIECES
    .map(type => `<button data-p="${type}" class="${pieceClass(state.game.turn())}">${pieceSymbol(type)}</button>`).join('');
  box.innerHTML = `<div class="promo-in"><p>Promover para:</p>${buttons}</div>`;
  box.hidden = false;
  onClick(box, 'button', ({ dataset }) => {
    box.hidden = true;
    playMove({ from, to, promotion: dataset.p });
  });
}
