import { Chess } from '../../chess/chess.js';
import { fromPerspective, scoreToCentipawns, winChance } from '../../shared/evaluation.js';
import { PIECE_VALUES } from '../../shared/pieces.js';
import { Ending, FactCategory, MistakeCategory, Phase, Result, resultFor } from '../categories.js';
import { MIN_LOSS, QUICK_MATE_MOVES, explainMistake, mateFor } from './explain-mistake.js';
import { matchOpening } from './opening-match.js';
import { pieceMapOf } from './piece-map.js';

const DEFAULT_DEPTHS = { scan: 14, confirm: 18 };
const SCAN_SHARE_OF_PROGRESS = 0.7;
const MATE_CENTIPAWNS = 10000;

const LOST_POSITION = -400;
const EASILY_WON_POSITION = 500;
const CLOSE_TO_MATE = 9000;
const MIN_LOSS_TO_PRACTISE = 15;

const CLEAR_ADVANTAGE = 300;
const ADVANTAGE_ON_TIMEOUT = 200;
const MIN_TIMEOUT_COST = 0.15;
const CASTLING_DEADLINE_PLY = 28;
const LATE_CASTLING_COST = 0.12;

const OPENING_LAST_PLY = 20;
const ENDGAME_VALUE = 20;
const ENDGAME_VALUE_WITHOUT_QUEENS = 26;

const OPPONENT_BLUNDER = 15;
const KEPT_ADVANTAGE_LOSS = 7;
const PLAYABLE_POSITION = -300;

/** Fatos da partida inteira, que não são um lance ruim. Cada função devolve um fato ou null. */
const FACT_FINDERS = [findMissedWin, findLossOnTime, findLateCastling];

/**
 * Descobre o que custou caro na partida. As posições vão todas para a fila de uma vez;
 * quem chama decide quantos motores trabalham ao mesmo tempo.
 *
 * evaluate(fen, { depth }) → linhas [{ cp, mate, pv }] do ponto de vista das brancas, ou null se foi cancelado.
 * Devolve null quando a análise é interrompida, ou o relatório no formato gravado:
 * { ev: avaliação por posição, errs, res, facts, op: abertura, hard: erros difíceis, chances: [usadas, total] }
 */
export async function analyzeGame(game, color, evaluate, {
  courses = [], onProgress = () => {}, isCancelled = () => false, depths = DEFAULT_DEPTHS,
} = {}) {
  const replay = replayGame(game, color);
  const scanned = await scanPositions(replay, evaluate, depths.scan, share => onProgress(share * SCAN_SHARE_OF_PROGRESS));
  if (isCancelled() || !scanned) return null;
  const mistakes = await explainCandidates(replay, scanned, evaluate, depths.confirm,
    share => onProgress(SCAN_SHARE_OF_PROGRESS + (1 - SCAN_SHARE_OF_PROGRESS) * share));
  if (isCancelled() || !mistakes) return null;

  const evaluations = scanned.map(({ centipawns }) => clampToMate(Math.round(centipawns)));
  const summary = { ...replay, evaluations, ending: game.end, result: resultFor(game.result, color) };
  return {
    ev: evaluations,
    errs: mistakes,
    res: summary.result,
    facts: FACT_FINDERS.map(find => find(summary)).filter(Boolean),
    op: matchOpening(game.sans, color, courses),
    hard: mistakes.filter(mistake => mistake.cat === MistakeCategory.HARD).length,
    chances: countUsedChances(summary),
  };
}

const clampToMate = centipawns => Math.max(-MATE_CENTIPAWNS, Math.min(MATE_CENTIPAWNS, centipawns));

function replayGame({ sans }, color) {
  const game = new Chess();
  const fens = [game.fen()];
  const moves = sans.map(san => {
    const move = game.move(san);
    fens.push(game.fen());
    return move;
  });
  const lastPly = sans.length;
  return {
    color, fens, moves, lastPly,
    isOver: game.isGameOver(),
    finalCentipawns: finalScore(game, color),
    isMyPly: ply => (ply % 2 === 1) === (color === 'w'),
  };
}

function finalScore(game, color) {
  if (!game.isCheckmate()) return 0;
  return game.turn() === color ? -MATE_CENTIPAWNS : MATE_CENTIPAWNS;
}

// ---------- varredura rápida de todas as posições ----------

async function scanPositions({ fens, lastPly, isOver, finalCentipawns, color }, evaluate, depth, onProgress) {
  let finished = 0;
  const positions = await Promise.all(fens.map(async (fen, ply) => {
    if (ply === lastPly && isOver) return { centipawns: finalCentipawns, line: null };
    const lines = await evaluate(fen, { depth });
    onProgress(++finished / fens.length);
    return lines?.length ? { centipawns: fromPerspective(scoreToCentipawns(lines[0]), color), line: lines[0] } : null;
  }));
  return positions.every(Boolean) ? positions : null;
}

function isCandidate(before, after, color) {
  if (before.centipawns <= LOST_POSITION) return false;
  const mate = before.line && mateFor(before.line, color);
  const missedQuickMate = mate > 0 && mate <= QUICK_MATE_MOVES && after.centipawns <= CLOSE_TO_MATE;
  if (missedQuickMate) return true;
  return after.centipawns < EASILY_WON_POSITION && winChance(before.centipawns) - winChance(after.centipawns) >= MIN_LOSS;
}

// ---------- análise funda dos lances suspeitos ----------

async function explainCandidates(replay, scanned, evaluate, depth, onProgress) {
  const { fens, moves, color, lastPly, isOver, isMyPly } = replay;
  const plies = moves.map((move, index) => index + 1)
    .filter(ply => isMyPly(ply) && isCandidate(scanned[ply - 1], scanned[ply], color));
  let finished = 0;
  const explained = await Promise.all(plies.map(async ply => {
    const endsGame = ply === lastPly && isOver;
    const [bestLines, replyLines] = await Promise.all([
      evaluate(fens[ply - 1], { depth }),
      endsGame ? null : evaluate(fens[ply], { depth }),
    ]);
    onProgress(++finished / plies.length);
    if (!bestLines?.length || (!replyLines && !endsGame)) return { isInterrupted: true };
    const mistake = explainMistake({
      fenBefore: fens[ply - 1], fenAfter: fens[ply], move: moves[ply - 1], color,
      bestLine: bestLines[0], replyLine: replyLines && replyLines[0], finalCentipawns: scanned[ply].centipawns,
    });
    return { mistake: mistake && locateMistake(mistake, fens[ply - 1], ply) };
  }));
  if (explained.some(({ isInterrupted }) => isInterrupted)) return null;
  return explained.map(({ mistake }) => mistake).filter(Boolean);
}

/** Erros difíceis de abertura e de final têm treino próprio. */
function locateMistake(mistake, fenBefore, ply) {
  const phase = phaseOf(fenBefore, ply);
  const hasOwnTraining = mistake.cat === MistakeCategory.HARD && mistake.loss >= MIN_LOSS_TO_PRACTISE && phase !== Phase.MIDDLEGAME;
  return { ...mistake, ...(hasOwnTraining ? { cat: phase } : {}), ply, phase };
}

function phaseOf(fen, ply) {
  const pieces = Object.values(pieceMapOf(new Chess(fen))).filter(({ type }) => type !== 'p');
  const value = pieces.reduce((sum, { type }) => sum + PIECE_VALUES[type], 0);
  const hasQueens = pieces.some(({ type }) => type === 'q');
  if (value <= ENDGAME_VALUE || (value <= ENDGAME_VALUE_WITHOUT_QUEENS && !hasQueens)) return Phase.ENDGAME;
  return ply <= OPENING_LAST_PLY ? Phase.OPENING : Phase.MIDDLEGAME;
}

// ---------- fatos da partida ----------

/** Posição ganha por pelo menos duas vezes seguidas, na minha vez, que não virou vitória. */
function findMissedWin({ evaluations, result, ending, isMyPly, lastPly, isOver }) {
  if (result !== Result.LOSS && result !== Result.DRAW) return null;
  const myTurns = evaluations.map((_, ply) => ply).filter(ply => isMyPly(ply + 1) && !(ply === lastPly && isOver));
  const isWinning = ply => evaluations[ply] >= CLEAR_ADVANTAGE;
  const winning = myTurns.filter((ply, index) =>
    isWinning(ply) && (isWinning(myTurns[index - 1]) || isWinning(myTurns[index + 1])));
  if (!winning.length) return null;
  const peak = Math.max(...winning.map(ply => evaluations[ply]));
  const ranOutOfTime = ending === Ending.TIME && evaluations[lastPly] >= ADVANTAGE_ON_TIMEOUT;
  return {
    cat: FactCategory.MISSED_WIN,
    at: winning[winning.length - 1],
    peak,
    how: ranOutOfTime ? 'tempo' : result === Result.DRAW ? 'empate' : 'erro',
    cost: (winChance(peak) / 100) * (result === Result.DRAW ? 0.5 : 1),
  };
}

function findLossOnTime({ evaluations, result, ending, lastPly }) {
  if (result !== Result.LOSS || ending !== Ending.TIME) return null;
  const finalEvaluation = evaluations[lastPly];
  return {
    cat: FactCategory.LOST_ON_TIME, at: lastPly, ev: finalEvaluation,
    cost: Math.max(MIN_TIMEOUT_COST, winChance(finalEvaluation) / 100),
  };
}

/** Rei sem roque com as damas ainda no tabuleiro. */
function findLateCastling({ moves, fens, lastPly, isMyPly }) {
  if (lastPly < CASTLING_DEADLINE_PLY) return null;
  const hasCastled = moves.slice(0, CASTLING_DEADLINE_PLY).some((move, index) => isMyPly(index + 1) && move.san.startsWith('O-O'));
  const queens = fens[CASTLING_DEADLINE_PLY].split(' ')[0].match(/q/gi) || [];
  return hasCastled || queens.length !== 2 ? null
    : { cat: FactCategory.LATE_CASTLING, at: CASTLING_DEADLINE_PLY, cost: LATE_CASTLING_COST };
}

/** Erros grandes do adversário que foram aproveitados. */
function countUsedChances({ evaluations, moves, isMyPly }) {
  const gainBetween = (from, to) => winChance(evaluations[to]) - winChance(evaluations[from]);
  const chances = moves.map((move, index) => index + 1).slice(0, -1).filter(ply =>
    !isMyPly(ply) && gainBetween(ply - 1, ply) >= OPPONENT_BLUNDER && evaluations[ply] > PLAYABLE_POSITION);
  const used = chances.filter(ply => gainBetween(ply + 1, ply) < KEPT_ADVANTAGE_LOSS);
  return [used.length, chances.length];
}
