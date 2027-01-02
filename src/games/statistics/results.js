import { Result, resultFor } from '../categories.js';

/** Resultado, ritmo e data de cada partida. */

const MILLISECONDS_PER_DAY = 864e5;
const EXPECTED_MOVES = 40;
const PACE_LIMITS = [[180, 'bullet'], [600, 'blitz'], [Infinity, 'rapid']];
const POINTS = { [Result.WIN]: 1, [Result.DRAW]: 0.5, [Result.LOSS]: 0 };

export const BOT_PACE = 'bot';
const UNKNOWN_PACE = 'outro';
const BOT_NAME = /^Bot \(/;

/** Com menos partidas que isso, um resultado ruim pode ser só azar. */
export const MIN_GAMES_TO_JUDGE = 8;

export const resultOf = game => resultFor(game.result, game.color);
export const hasResult = game => resultOf(game) in POINTS;
export const isWin = game => resultOf(game) === Result.WIN;
export const isLoss = game => resultOf(game) === Result.LOSS;
export const pointsOf = game => POINTS[resultOf(game)];

const isBotGame = game => BOT_NAME.test(game.color === 'w' ? game.black : game.white);

/** '600+5' → { base: 600, increment: 5 }; null para outros formatos. */
export function parseTimeControl(timeControl) {
  const match = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(timeControl || '');
  return match ? { base: Number(match[1]), increment: Number(match[2] || 0) } : null;
}

export function paceOf(game) {
  if (isBotGame(game)) return BOT_PACE;
  if (game.pace) return game.pace;
  const control = parseTimeControl(game.tc);
  if (!control) return UNKNOWN_PACE;
  const expectedSeconds = control.base + EXPECTED_MOVES * control.increment;
  return PACE_LIMITS.find(([limit]) => expectedSeconds < limit)[1];
}

/** Total de partidas com resultado e aproveitamento, de 0 a 100. */
export function tally(games) {
  const count = result => games.filter(game => resultOf(game) === result).length;
  const [wins, draws, losses] = [Result.WIN, Result.DRAW, Result.LOSS].map(count);
  const total = wins + draws + losses;
  return { total, wins, draws, losses, score: total ? ((wins + draws / 2) / total) * 100 : 0 };
}

const MAX_SHARE_GAP = 0.25;

/** Falso quando as derrotas foram muito mais analisadas que as vitórias (ou o contrário): médias por partida enganariam. */
export function isFairSample(games) {
  const analyzedShare = group => (group.length ? group.filter(game => game.r).length / group.length : null);
  const [wins, losses] = [isWin, isLoss].map(matches => analyzedShare(games.filter(matches)));
  return wins === null || losses === null || Math.abs(wins - losses) <= MAX_SHARE_GAP;
}

/** Dia da partida, em dias corridos, ou null quando o PGN não traz a data. */
function dayOf({ date }) {
  const match = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(date || '');
  return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / MILLISECONDS_PER_DAY : null;
}

/** Partidas dos últimos dias, contados da mais nova. As sem data não têm como ser separadas, então entram. */
export function gamesWithinDays(games, days) {
  if (!days) return games;
  const newest = Math.max(...games.map(dayOf).filter(day => day !== null));
  if (!Number.isFinite(newest)) return games;
  return games.filter(game => dayOf(game) === null || newest - dayOf(game) < days);
}

/** Da partida mais antiga para a mais nova, só onde há rating. */
export const ratingHistory = games => [...games].reverse()
  .map(game => ({ rating: game.color === 'w' ? game.we : game.be, game }))
  .filter(({ rating }) => rating > 0);
