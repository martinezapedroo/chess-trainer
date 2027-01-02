import { endingsByResult, lossByPhase, winningPositions } from '../statistics/game-outcomes.js';
import { evolution } from '../statistics/evolution.js';
import { weakOpenings } from '../statistics/opening-results.js';
import { BOT_PACE, gamesWithinDays, paceOf, ratingHistory, tally } from '../statistics/results.js';
import { timeUsage } from '../statistics/time-usage.js';
import { groupBy } from '../../shared/collections.js';
import { MISTAKE_TOPICS, diagnose } from '../topics.js';

const PERIODS = [{ days: 30, name: 'Último mês' }, { days: 90, name: 'Últimos 3 meses' }, { days: 0, name: 'Tudo' }];
const DEFAULT_PERIOD = 90;
const MIN_GAMES_IN_PERIOD = 5;

/**
 * Tudo o que o relatório geral mostra, só em números. games: mais nova primeiro.
 * filter: { pace, days } escolhidos pelo usuário; valem os padrões quando não há partidas para eles.
 */
export function buildOverview({ games: allGames, filter, library }) {
  const paces = countPaces(allGames);
  const pace = choosePace(paces, filter.pace);
  const history = allGames.filter(game => paceOf(game) === pace);
  const periods = availablePeriods(history);
  const days = choosePeriod(periods, filter.days);
  const games = gamesWithinDays(history, days);
  const recentGames = gamesWithinDays(history, days || DEFAULT_PERIOD);
  const analyzed = games.filter(game => game.r);
  return {
    paces, pace, periods, days, history, games, recentGames, analyzed,
    results: {
      all: tally(games),
      white: tally(games.filter(game => game.color === 'w')),
      black: tally(games.filter(game => game.color === 'b')),
    },
    diagnoses: diagnose(analyzed, library).sort((a, b) => b.cost - a.cost),
    weakOpenings: weakOpenings(recentGames),
    time: timeUsage(games),
    winning: winningPositions(analyzed),
    lossByPhase: lossByPhase(analyzed),
    endings: endingsByResult(games),
    evolution: evolution(history, MISTAKE_TOPICS), // sempre no histórico todo do ritmo, qualquer que seja o período
    ratings: ratingHistory(games),
  };
}

const countPaces = games => [...groupBy(games, paceOf)]
  .map(([pace, { length }]) => ({ pace, count: length }))
  .sort((a, b) => b.count - a.count);

function choosePace(paces, wanted) {
  if (paces.some(({ pace }) => pace === wanted)) return wanted;
  return (paces.find(({ pace }) => pace !== BOT_PACE) || paces[0]).pace;
}

/** Um período só aparece se tiver partidas suficientes e for diferente do histórico todo. */
const availablePeriods = history => PERIODS
  .map(period => ({ ...period, count: gamesWithinDays(history, period.days).length }))
  .filter(({ days, count }) => !days || (count >= MIN_GAMES_IN_PERIOD && count < history.length));

function choosePeriod(periods, wanted) {
  const isAvailable = days => periods.some(period => period.days === days);
  if (isAvailable(wanted)) return wanted;
  return isAvailable(DEFAULT_PERIOD) ? DEFAULT_PERIOD : 0;
}

