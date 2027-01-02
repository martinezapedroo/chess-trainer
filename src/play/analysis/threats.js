import { figurineMove } from '../../shared/notation.js';
import { PIECE_NAMES, PIECES_WITH_ARTICLE, opponentOf } from '../../shared/pieces.js';
import { isMate, materialGain, targetValue, valuableTargets, withTurn } from './position-facts.js';

const MATE_VALUE = 100;
const MAX_THREATS = 4;

export const ThreatKind = Object.freeze({ MATE: 'mate', CAPTURE: 'capture', FORK: 'fork' });

/** O que a cor dada faria se fosse a vez dela: mates, capturas com lucro e garfos. */
export function threatsOf(game, color) {
  const position = withTurn(game, color);
  if (!position) return [];
  const moves = position.moves({ verbose: true });
  const threats = [
    ...moves.map(move => mateOrCapture(position, move)),
    ...moves.map(move => fork(position, move)),
  ].filter(Boolean).sort((a, b) => b.value - a.value);
  return keepFirstOfEachMove(threats).slice(0, MAX_THREATS);
}

export const hasMateThreat = (game, color) => threatsOf(game, color).some(threat => threat.kind === ThreatKind.MATE);

function mateOrCapture(position, move) {
  if (isMate(move)) return { kind: ThreatKind.MATE, move, value: MATE_VALUE };
  const value = move.captured ? materialGain(position, move) : 0;
  return value > 0 ? { kind: ThreatKind.CAPTURE, move, value } : null;
}

function fork(position, move) {
  if (move.captured) return null;
  position.move(move);
  const isSafe = position.attackers(move.to, opponentOf(move.color)).length === 0;
  const targets = isSafe ? valuableTargets(position, move) : [];
  position.undo();
  if (targets.length < 2) return null;
  return { kind: ThreatKind.FORK, move, targets, value: Math.min(...targets.map(targetValue)) };
}

function keepFirstOfEachMove(threats) {
  const seen = new Set();
  return threats.filter(({ move }) => !seen.has(move.san) && seen.add(move.san));
}

const DESCRIPTIONS = {
  [ThreatKind.MATE]: ({ move }) => `<b>${figurineMove(move.san)}</b> é xeque-mate!`,
  [ThreatKind.CAPTURE]: ({ move, value }) =>
    `${PIECE_NAMES[move.piece]} toma ${PIECES_WITH_ARTICLE[move.captured]} em ${move.to} (<b>${figurineMove(move.san)}</b>, ganha ~${value})`,
  [ThreatKind.FORK]: ({ move, targets }) => {
    const names = targets.map(({ type, square }) => `${PIECE_NAMES[type].toLowerCase()} ${square}`).join(' e ');
    return `<b>${figurineMove(move.san)}</b>: ataque duplo do ${PIECE_NAMES[move.piece].toLowerCase()} em ${names}`;
  },
};

export const describeThreat = threat => DESCRIPTIONS[threat.kind](threat);
