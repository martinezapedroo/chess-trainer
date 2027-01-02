import { PIECE_VALUES, PIECES_WITH_ARTICLE, opponentOf } from '../../shared/pieces.js';
import { FILES, relativeRank, squareCoordinates } from '../../shared/squares.js';
import { FileKind, fileKind, findKing, hangingPieces, isEndgame, isMate, isPassedPawn, materialGain, valuableTargets } from './position-facts.js';
import { hasMateThreat } from './threats.js';

/** Avaliação simples de cada lance, em peões, com o motivo em palavras. Serve quando não há motor. */

export const MoveQuality = Object.freeze({ GREAT: 'great', GOOD: 'good', NEUTRAL: 'ok', BAD: 'bad' });

const MATE_SCORE = 1000;
const ALLOWS_MATE_PENALTY = 500;
const BAD_SCORE = -1.5;
const GOOD_MARGIN = 0.6;
const GOOD_MOVES_LIMIT = 3;
const CHECK_BONUS = 0.15;
const EARLY_QUEEN_PENALTY = 0.35;
const EARLY_QUEEN_REASON = 'Dama cedo demais';

const isCastling = move => /[kq]/.test(move.flags);

/**
 * Regras de posição. Cada uma recebe o lance em contexto e devolve { score, reason } ou null.
 * Para ensinar um princípio novo, acrescente uma regra; as outras não mudam.
 */
const POSITIONAL_RULES = [
  function castling({ move, moveNumber }) {
    return isCastling(move) && moveNumber <= 25 && { score: 1, reason: 'Roque: rei em segurança' };
  },
  function development({ move, moveNumber, fromRank }) {
    return 'nb'.includes(move.piece) && fromRank === 1 && moveNumber <= 15 && { score: 0.45, reason: 'Desenvolve uma peça' };
  },
  function centerPawn({ move, moveNumber, fromRank, toRank }) {
    return move.piece === 'p' && moveNumber <= 12 && 'de'.includes(move.to[0]) && toRank === 4 && fromRank === 2
      && { score: 0.35, reason: 'Ocupa o centro' };
  },
  function earlyQueen({ move, moveNumber }) {
    return move.piece === 'q' && moveNumber <= 7 && !move.captured && { score: -EARLY_QUEEN_PENALTY, reason: EARLY_QUEEN_REASON };
  },
  function kingWalk({ move, endgame }) {
    return move.piece === 'k' && !isCastling(move) && !endgame && !move.captured && { score: -0.6, reason: 'Rei sai da segurança' };
  },
  function knightOnTheRim({ move }) {
    return move.piece === 'n' && 'ah'.includes(move.to[0]) && !move.captured && { score: -0.15 };
  },
  function centralKnight({ move, toFile, toRank }) {
    return move.piece === 'n' && toFile >= 2 && toFile <= 5 && toRank >= 3 && toRank <= 6 && { score: 0.1 };
  },
  function activeKing({ move, endgame, toFile }) {
    if (!endgame || move.piece !== 'k') return null;
    const distanceToCenter = Math.abs(3.5 - toFile) + Math.abs(4.5 - Number(move.to[1]));
    return { score: (7 - distanceToCenter) * 0.05 };
  },
  function castledKingShield({ game, move, color, moveNumber, endgame }) {
    if (move.piece !== 'p' || endgame || moveNumber >= 40 || !'fgh'.includes(move.from[0])) return null;
    const king = findKing(game, color);
    return king && 'gh'.includes(king[0]) && relativeRank(Number(king[1]), color) === 1
      && { score: -0.25, reason: 'Enfraquece o próprio roque' };
  },
  function rookFile({ game, move, color }) {
    if (move.piece !== 'r') return null;
    return {
      [FileKind.OPEN]: { score: 0.25, reason: 'Torre na coluna aberta' },
      [FileKind.SEMI_OPEN]: { score: 0.12, reason: 'Torre na coluna semiaberta' },
    }[fileKind(game, FILES.indexOf(move.to[0]), color)];
  },
  function passedPawn({ game, move, color, endgame, toRank }) {
    return endgame && move.piece === 'p' && isPassedPawn(game, move.to, color)
      && { score: 0.3 + toRank * 0.05, reason: 'Avança peão passado' };
  },
  function savesPiece({ move, hangingSquares }) {
    return hangingSquares.has(move.from) && { score: 0, reason: 'Salva a peça atacada' };
  },
];

/** Todos os lances da posição, do melhor para o pior: [{ move, score, reasons, quality }]. */
export function scoreMoves(game) {
  const color = game.turn();
  const situation = {
    game,
    color,
    moveNumber: game.moveNumber(),
    endgame: isEndgame(game),
    hangingSquares: new Set(hangingPieces(game, color).map(piece => piece.square)),
    isMateThreatened: hasMateThreat(game, opponentOf(color)),
  };
  const scored = game.moves({ verbose: true })
    .map(move => scoreMove(move, situation))
    .sort((a, b) => b.score - a.score);
  markGoodMoves(scored);
  return scored;
}

function scoreMove(move, situation) {
  if (isMate(move)) return { move, score: MATE_SCORE, reasons: ['Xeque-mate!'], quality: MoveQuality.GREAT };
  const positional = applyPositionalRules(move, situation);
  const consequences = examineConsequences(situation.game, move);
  const tactical = judgeReply(move, consequences, situation.isMateThreatened);
  const threat = describeCreatedThreat(consequences);
  const undoesQueenPenalty = tactical.parriesMate && positional.reasons.includes(EARLY_QUEEN_REASON);
  const score = sum([
    ...materialScores(move),
    ...positional.scores,
    move.san.includes('+') ? CHECK_BONUS : 0,
    tactical.score,
    undoesQueenPenalty ? EARLY_QUEEN_PENALTY : 0,
    threat.score,
  ]);
  return {
    move,
    score,
    reasons: [
      ...tactical.reasons,
      ...threat.reasons,
      ...positional.reasons.filter(reason => !undoesQueenPenalty || reason !== EARLY_QUEEN_REASON),
    ],
    quality: score <= BAD_SCORE ? MoveQuality.BAD : MoveQuality.NEUTRAL,
  };
}

const sum = numbers => numbers.reduce((total, number) => total + number, 0);

const materialScores = move =>
  [move.captured ? PIECE_VALUES[move.captured] : 0, move.promotion ? PIECE_VALUES[move.promotion] - 1 : 0];

function applyPositionalRules(move, situation) {
  const [toFile, toRank] = squareCoordinates(move.to);
  const [, fromRank] = squareCoordinates(move.from);
  const context = {
    ...situation, move, toFile,
    fromRank: relativeRank(fromRank, situation.color),
    toRank: relativeRank(toRank, situation.color),
  };
  const findings = POSITIONAL_RULES.map(rule => rule(context)).filter(Boolean);
  return {
    scores: findings.map(finding => finding.score),
    reasons: findings.map(finding => finding.reason).filter(Boolean),
  };
}

function examineConsequences(game, move) {
  game.move(move);
  const consequences = { reply: strongestReply(game), targets: valuableTargets(game, move), isSafe: isSafeOn(game, move) };
  game.undo();
  return consequences;
}

function isSafeOn(game, { to, piece, color }) {
  const attackers = game.attackers(to, opponentOf(color));
  const isDefended = game.attackers(to, color).length > 0;
  return attackers.every(square => PIECE_VALUES[game.get(square).type] >= PIECE_VALUES[piece] && isDefended);
}

function strongestReply(game) {
  let best = { isMate: false, gain: 0, move: null };
  for (const move of game.moves({ verbose: true })) {
    if (isMate(move)) return { ...best, isMate: true };
    const gain = move.captured || move.promotion ? materialGain(game, move) : 0;
    if (gain > best.gain) best = { isMate: false, gain, move };
  }
  return best;
}

function judgeReply(move, { reply }, isMateThreatened) {
  const reasons = [];
  let score = 0;
  let parriesMate = false;
  if (reply.isMate) {
    score -= ALLOWS_MATE_PENALTY;
    reasons.push('Permite mate em 1!');
  } else if (isMateThreatened) {
    parriesMate = true;
    reasons.push('Impede a ameaça de mate');
  } else if (reply.gain > 0) {
    score -= reply.gain;
    reasons.push(`Perde material: o oponente toma ${PIECES_WITH_ARTICLE[reply.move.captured] || 'material'} em ${reply.move.to} (−${reply.gain})`);
  }
  const exchange = describeCapture(move, reply.gain);
  return { score, parriesMate, reasons: exchange ? [...reasons, exchange] : reasons };
}

function describeCapture(move, replyGain) {
  if (!move.captured) return null;
  const netGain = PIECE_VALUES[move.captured] - replyGain;
  if (netGain > 0) return `Ganha material (+${netGain})`;
  return netGain === 0 && replyGain > 0 ? 'Troca de peças' : null;
}

function describeCreatedThreat({ targets, isSafe }) {
  if (!isSafe || !targets.length) return { score: 0, reasons: [] };
  if (targets.length >= 2) return { score: 0.9, reasons: ['Ataque duplo (garfo)!'] };
  const [{ type, square }] = targets;
  return { score: 0.2, reasons: [`Ameaça ${PIECES_WITH_ARTICLE[type]} em ${square}`] };
}

function markGoodMoves(scored) {
  if (!scored.length) return;
  const goodEnough = scored[0].score - GOOD_MARGIN;
  scored.slice(0, GOOD_MOVES_LIMIT)
    .filter(({ quality, score }) => quality === MoveQuality.NEUTRAL && score >= goodEnough)
    .forEach(scoredMove => { scoredMove.quality = MoveQuality.GOOD; });
}
