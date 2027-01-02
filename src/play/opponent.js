import { moveFromUci } from '../shared/position.js';
import { scoredMoves } from './analysis/scored-moves.js';
import { SearchTag, helperEngine } from './engine/engines.js';
import { analysis } from './engine/live-analysis.js';
import { suggestBookMoves } from './openings/current-opening.js';
import { BOT_LEVELS, isMyTurn, state } from './state.js';
import { view } from './view.js';

const THINKING_DELAY_MS = 450;
const HEURISTIC_MARGIN = 0.35;
const HEURISTIC_CHOICES = 3;
let timer = null;

export const cancelOpponentMove = () => clearTimeout(timer);

/** play(san): joga o lance escolhido pelo oponente automático. */
export function scheduleOpponentMove(play) {
  cancelOpponentMove();
  const isAtTheEnd = state.ply === state.line.length;
  if (!state.isOpponentAutomatic || isMyTurn() || state.game.isGameOver() || !isAtTheEnd) return;
  const fen = state.game.fen();
  const isStillCurrent = () => state.game.fen() === fen;
  timer = setTimeout(async () => {
    if (!isStillCurrent()) return;
    const san = await chooseMove(fen, isStillCurrent);
    if (san && isStillCurrent()) play(san);
  }, THINKING_DELAY_MS);
}

async function chooseMove(fen, isStillCurrent) {
  const canUseEngine = analysis.isOn && helperEngine.ready;
  const bookMoves = suggestBookMoves();
  const shouldUseEngine = canUseEngine && (state.bot || !bookMoves.length);
  if (!shouldUseEngine) return bookMoves.length ? pickByShare(bookMoves) : pickByHeuristic();
  view.opponentThinking();
  const san = await pickByEngine(fen, BOT_LEVELS[state.level], isStillCurrent);
  return san || (isStillCurrent() ? pickByHeuristic() : null);
}

function pickByShare(bookMoves) {
  const target = Math.random();
  let accumulated = 0;
  const chosen = bookMoves.find(({ share }) => {
    accumulated += share;
    return target <= accumulated;
  });
  return (chosen || bookMoves[0]).san;
}

const randomItem = items => items[Math.floor(Math.random() * items.length)];

async function pickByEngine(fen, { skill, depth, movetime, multipv, blunderChance }, isStillCurrent) {
  const result = await helperEngine.run({ tag: SearchTag.OPPONENT, priority: true, fen, skill, depth, movetime, multipv: multipv || 1 });
  if (!result || !isStillCurrent()) return null;
  const playsWeaker = blunderChance && result.lines.length > 1 && Math.random() < blunderChance;
  const weakerLines = playsWeaker ? result.lines.filter(line => !losesToMate(line, state.game.turn())) : [];
  const uci = weakerLines.length ? randomItem(weakerLines).pv[0] : result.best;
  return moveFromUci(fen, uci)?.san ?? null;
}

const losesToMate = ({ mate }, color) => mate != null && (color === 'w' ? mate < 0 : mate > 0);

function pickByHeuristic() {
  const moves = scoredMoves();
  if (!moves.length) return null;
  const candidates = moves.filter(({ score }) => score >= moves[0].score - HEURISTIC_MARGIN).slice(0, HEURISTIC_CHOICES);
  return randomItem(candidates).move.san;
}
