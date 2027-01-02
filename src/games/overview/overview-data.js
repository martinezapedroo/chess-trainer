import { endingsByResult, lossByPhase, winningPositions } from '../statistics/game-outcomes.js';
import { NO_FOCUS, matchesFocus, weakestFirstMove } from '../statistics/focus.js';
import { lossCauses } from '../statistics/loss-causes.js';
import { evolution } from '../statistics/evolution.js';
import { weakOpenings } from '../statistics/opening-results.js';
import { BOT_PACE, gamesWithinDays, isFairSample, paceOf, ratingHistory, tally } from '../statistics/results.js';
import { timeUsage } from '../statistics/time-usage.js';
import { average, groupBy } from '../../shared/collections.js';
import { MISTAKE_TOPICS, diagnose } from '../topics.js';

const PERIODS = [{ days: 30, name: 'Último mês' }, { days: 90, name: 'Últimos 3 meses' }, { days: 0, name: 'Tudo' }];
const DEFAULT_PERIOD = 90;
const MIN_GAMES_IN_PERIOD = 5;

/**
 * Tudo o que o relatório geral mostra, só em números. games: mais nova primeiro.
 * filter: { pace, days } escolhidos pelo usuário; valem os padrões quando não há partidas para eles.
 * focus: recorte por cor e abertura (ver focus.js); some quando o período não tem partidas assim.
 */
export function buildOverview({ games: allGames, filter, focus: wantedFocus = NO_FOCUS, library }) {
  const paces = countPaces(allGames);
  const pace = choosePace(paces, filter.pace);
  const paceGames = allGames.filter(game => paceOf(game) === pace);
  const periods = availablePeriods(paceGames);
  const days = choosePeriod(periods, filter.days);
  const periodGames = gamesWithinDays(paceGames, days);
  const focus = periodGames.some(game => matchesFocus(game, wantedFocus)) ? wantedFocus : NO_FOCUS;
  const keepFocused = games => games.filter(game => matchesFocus(game, focus));
  const history = keepFocused(paceGames);
  const games = keepFocused(periodGames);
  const recentGames = keepFocused(gamesWithinDays(paceGames, days || DEFAULT_PERIOD));
  const analyzed = games.filter(game => game.r);
  return {
    paces, pace, periods, days, focus, periodGames, history, games, recentGames, analyzed,
    results: { all: tally(periodGames), white: tallyColor(periodGames, 'w'), black: tallyColor(periodGames, 'b') },
    focused: tally(games),
    previous: days ? tally(keepFocused(gamesBefore(paceGames, days))) : null,
    ratingGap: averageRatingGap(games),
    losses: lossCauses(games),
    diagnoses: diagnose(analyzed, library).sort((a, b) => b.cost - a.cost),
    weakFirstMove: focus.opening ? null : weakestFirstMove(games),
    weakOpenings: focus.opening ? [] : weakOpenings(recentGames),
    time: timeUsage(games),
    winning: isFairSample(games) ? winningPositions(analyzed) : null,
    lossByPhase: lossByPhase(analyzed),
    endings: endingsByResult(games),
    evolution: evolution(history, MISTAKE_TOPICS), // sempre no histórico todo do ritmo, qualquer que seja o período
    ratings: ratingHistory(periodGames),
  };
}

const tallyColor = (games, color) => tally(games.filter(game => game.color === color));

/** As partidas dos mesmos tantos dias logo antes do período. */
function gamesBefore(games, days) {
  const current = gamesWithinDays(games, days);
  return gamesWithinDays(games, 2 * days).filter(game => !current.includes(game));
}

/** Quanto os adversários têm a mais de rating, em média; null quando as partidas não trazem os dois ratings. */
const averageRatingGap = games => average(games
  .filter(({ we, be }) => we > 0 && be > 0)
  .map(({ we, be, color }) => (color === 'w' ? be - we : we - be)));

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

