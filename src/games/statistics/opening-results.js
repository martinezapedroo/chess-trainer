import { average, groupBy } from '../../shared/collections.js';
import { MIN_GAMES_TO_JUDGE, tally } from './results.js';

const PLY_AFTER_OPENING = 20;
const EVALUATION_LIMIT = 500; // para uma partida só não dominar a média
const MIN_EVALUATIONS = 2;

export const BAD_START = -80;
export const GOOD_START = 80;
const MIN_EVALUATIONS_TO_JUDGE = 4;
export const SCORE_GAP = 15;

export const OTHER_OPENINGS = 'Outras';

/** Resultados por família de abertura, da mais jogada para a menos jogada. */
export function openingResults(games, color) {
  const mine = games.filter(game => game.color === color && game.o);
  const overallScore = tally(mine).score;
  return [...groupBy(mine, game => game.o.fam)]
    .map(([family, familyGames]) => summarizeOpening(family, color, familyGames, overallScore))
    .sort((a, b) => b.games.length - a.games.length || b.pointsLost - a.pointsLost);
}

const largestFirst = groups => [...groups].sort((a, b) => b[1].length - a[1].length);

function summarizeOpening(family, color, games, overallScore) {
  const results = tally(games);
  const evaluations = games
    .filter(game => game.r?.ev.length > PLY_AFTER_OPENING)
    .map(game => Math.max(-EVALUATION_LIMIT, Math.min(EVALUATION_LIMIT, game.r.ev[PLY_AFTER_OPENING])));
  return {
    family, color, games, results,
    courseId: largestFirst(groupBy(games, game => game.o.c))[0]?.[0] ?? null,
    evaluation: evaluations.length >= MIN_EVALUATIONS ? average(evaluations) : null,
    evaluatedGames: evaluations.length,
    lastPlayed: games.map(game => game.date || '').sort().pop(),
    gamesInCourse: games.filter(game => game.o.c).length,
    gamesLeftFirst: games.filter(game => game.o.left).length,
    variations: largestFirst(groupBy(games, game => game.o.varr || null)).map(([name, { length }]) => ({ name, count: length })),
    pointsLost: (results.total * Math.max(0, overallScore - results.score)) / 100,
  };
}

/** Precisa de treino: aparece o bastante e rende bem menos que a média do próprio jogador, ou já sai pior da abertura. */
export function weakOpenings(games) {
  const { score: overallScore } = tally(games);
  const isWeak = ({ results: { score }, evaluation, evaluatedGames }) => score <= overallScore - SCORE_GAP
    || (evaluatedGames >= MIN_EVALUATIONS_TO_JUDGE && evaluation <= BAD_START && score < overallScore);
  return ['w', 'b']
    .flatMap(color => openingResults(games, color))
    .filter(opening => opening.family !== OTHER_OPENINGS && opening.results.total >= MIN_GAMES_TO_JUDGE && isWeak(opening))
    .sort((a, b) => b.pointsLost - a.pointsLost);
}
