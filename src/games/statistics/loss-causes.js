import { Chess } from '../../chess/chess.js';
import { Ending, FactCategory, MISSED_MATE, MistakeCategory, Phase, Result, isOpponentChance } from '../categories.js';
import { groupBy } from '../../shared/collections.js';
import { isLoss, parseTimeControl, resultOf } from './results.js';

const PLAYABLE = -100;
const PLAYABLE_ON_TIMEOUT = -200;
const LOW_CLOCK_SHARE = 0.1;
const OPENING_LAST_PLY = 20;
const DRAW_COST = 0.5;

export const Cause = Object.freeze({
  CLOCK: 'relogio', RESIGNED_EARLY: 'desistiu', MISSED_WIN: 'ganha', THREAT: 'ameaca', CHANCE: 'chance', OPENING: 'abertura', ENDGAME: 'final', POSITION: 'posicao',
});

const MISSED_CHANCES = [MistakeCategory.TACTIC_MISSED, MistakeCategory.FREE_CAPTURE];

/** Cada partida tem uma causa só: a primeira que servir. Assim a soma das causas é o total de partidas. */
const CAUSE_RULES = [
  [Cause.CLOCK, ({ game, finalEvaluation }) => isLoss(game) && game.end === Ending.TIME && finalEvaluation >= PLAYABLE_ON_TIMEOUT],
  [Cause.RESIGNED_EARLY, ({ game, finalEvaluation }) => isLoss(game) && game.end === Ending.RESIGNATION && finalEvaluation >= PLAYABLE],
  [Cause.MISSED_WIN, ({ missedWin }) => Boolean(missedWin)],
  [Cause.THREAT, ({ mistake }) => Boolean(mistake) && isOpponentChance(mistake)],
  [Cause.CHANCE, ({ mistake }) => MISSED_CHANCES.includes(mistake?.cat) || mistake?.sub === MISSED_MATE],
  [Cause.OPENING, ({ ply }) => ply <= OPENING_LAST_PLY],
  [Cause.ENDGAME, ({ mistake }) => mistake?.phase === Phase.ENDGAME],
  [Cause.POSITION, () => true],
];

/**
 * Por que as partidas não foram vencidas. Conta as derrotas e, já analisados, os empates em que houve vantagem clara.
 * Devolve { lossCount, pending: derrotas sem análise, cases, causes: [{ cause, cases, traits, cost }], common }.
 * case: { game, cause, ply: momento que decidiu, mistake: erro daquele momento ou null, missedWin, isLowOnTime, isStalemate }
 */
export function lossCauses(games) {
  const losses = games.filter(isLoss);
  const cases = games.filter(game => game.r).filter(game => isLoss(game) || (isDraw(game) && missedWinOf(game))).map(explainGame);
  const causes = [...groupBy(cases, ({ cause }) => cause)]
    .map(([cause, group]) => ({ cause, cases: group, traits: commonTraits(group), cost: group.reduce((sum, { game }) => sum + (isLoss(game) ? 1 : DRAW_COST), 0) }))
    .sort((a, b) => b.cost - a.cost);
  return { lossCount: losses.length, pending: losses.filter(game => !game.r), cases, causes, common: commonTraits(cases) };
}

const isDraw = game => resultOf(game) === Result.DRAW;
const missedWinOf = game => game.r.facts.find(({ cat }) => cat === FactCategory.MISSED_WIN);

function explainGame(game) {
  const { ev: evaluations, errs: mistakes } = game.r;
  const missedWin = missedWinOf(game) || null;
  const lastGoodPly = missedWin ? missedWin.at : evaluations.map(evaluation => evaluation >= PLAYABLE).lastIndexOf(true);
  const mistake = mistakes.find(({ ply }) => ply > lastGoodPly) || null;
  const moment = {
    game, missedWin, mistake,
    ply: mistake ? mistake.ply : Math.min(lastGoodPly + 1, game.sans.length),
    finalEvaluation: evaluations[evaluations.length - 1],
  };
  const [cause] = CAUSE_RULES.find(([, matches]) => matches(moment));
  const decisive = cause === Cause.CLOCK ? { ...moment, mistake: null, ply: game.sans.length } : moment; // quem decidiu foi o relógio, não um lance
  return { ...decisive, cause, isLowOnTime: isLowOnTime(decisive), isStalemate: isDraw(game) && endsInStalemate(game) };
}

function isLowOnTime({ game, mistake }) {
  const control = parseTimeControl(game.tc);
  return Boolean(mistake && control && game.clk) && game.clk[mistake.ply - 1] < control.base * LOW_CLOCK_SHARE;
}

function endsInStalemate({ sans }) {
  const position = new Chess();
  sans.forEach(san => position.move(san));
  return position.isStalemate();
}

/** O que várias dessas partidas têm em comum, qualquer que seja a causa. */
function commonTraits(cases) {
  const count = matches => cases.filter(matches).length;
  return {
    wasWinning: count(({ missedWin }) => missedWin),
    unseenThreat: count(({ mistake }) => mistake && isOpponentChance(mistake)),
    lowOnTime: count(moment => moment.isLowOnTime),
    stalemates: count(({ isStalemate }) => isStalemate),
    inEndgame: count(({ mistake }) => mistake?.phase === Phase.ENDGAME),
    decidedInOpening: count(({ ply, missedWin }) => !missedWin && ply <= OPENING_LAST_PLY),
  };
}
