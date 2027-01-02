import { average } from '../../shared/collections.js';
import { Ending, isImportant } from '../categories.js';
import { MIN_GAMES_TO_JUDGE, hasResult, isFairSample, isLoss, pointsOf } from './results.js';

const MAX_RESULTS = 40;
const MAX_ANALYZED = 20;
const MIN_MISTAKES = 3;
const SIGNIFICANCE = 1.3; // em erros-padrão: abaixo disso, a diferença pode ser acaso

export const Trend = Object.freeze({ BETTER: 1, SAME: 0, WORSE: -1 });

const SHARES = [
  { name: 'No total', valueOf: pointsOf, includes: () => true, isHigherBetter: true },
  { name: 'De brancas', valueOf: pointsOf, isColor: true, includes: game => game.color === 'w', isHigherBetter: true },
  { name: 'De pretas', valueOf: pointsOf, isColor: true, includes: game => game.color === 'b', isHigherBetter: true },
  { name: 'Derrotas no tempo', valueOf: game => Number(isLoss(game) && game.end === Ending.TIME), includes: () => true, isHigherBetter: false },
];

/**
 * Compara as partidas mais recentes com a mesma quantidade logo antes. games: mais nova primeiro.
 * shares são percentuais; rates são erros por partida. Cada item: { name, now, before, trend }.
 */
export function evolution(games, topics) {
  const withResult = splitInHalves(games.filter(hasResult), MAX_RESULTS);
  const analyzedGames = games.filter(game => game.r);
  const halves = splitInHalves(analyzedGames, MAX_ANALYZED);
  const isFair = !halves || isFairSample(games.slice(0, games.indexOf(halves.earlier[halves.earlier.length - 1]) + 1));
  const analyzed = isFair ? halves : null;
  const hasBothColors = new Set(games.map(({ color }) => color)).size > 1;
  const mistakeKinds = [
    { name: 'Erros importantes', includes: isImportant },
    ...topics.map(({ title, categories }) => ({ name: title, includes: mistake => categories.includes(mistake.cat) })),
  ];
  return {
    resultsPerHalf: withResult ? withResult.recent.length : 0,
    analyzedPerHalf: analyzed ? analyzed.recent.length : 0,
    analyzedTotal: analyzedGames.length,
    isFair,
    shares: withResult ? SHARES.filter(({ isColor }) => !isColor || hasBothColors).map(share => compareShare(withResult, share)).filter(Boolean) : [],
    rates: analyzed ? mistakeKinds.map(kind => compareRate(analyzed, kind)).filter(Boolean) : [],
  };
}

function splitInHalves(games, maximum) {
  const size = Math.min(maximum, Math.floor(games.length / 2));
  return size >= MIN_GAMES_TO_JUDGE ? { recent: games.slice(0, size), earlier: games.slice(size, 2 * size) } : null;
}

function compareShare({ recent, earlier }, { name, valueOf, includes, isHigherBetter }) {
  const [recentGames, earlierGames] = [recent, earlier].map(games => games.filter(includes));
  if (Math.min(recentGames.length, earlierGames.length) < MIN_GAMES_TO_JUDGE) return null;
  const [now, before] = [recentGames, earlierGames].map(games => average(games.map(valueOf)) * 100);
  const share = (now + before) / 200;
  const standardError = 100 * Math.sqrt(share * (1 - share) * (1 / recentGames.length + 1 / earlierGames.length));
  return { name, now, before, trend: trendOf(now - before, standardError, isHigherBetter) };
}

function compareRate({ recent, earlier }, { name, includes }) {
  const [recentCount, earlierCount] = [recent, earlier].map(games =>
    games.reduce((total, game) => total + game.r.errs.filter(includes).length, 0));
  if (recentCount + earlierCount < MIN_MISTAKES) return null;
  const now = recentCount / recent.length;
  const before = earlierCount / recent.length;
  const standardError = Math.sqrt(recentCount + earlierCount) / recent.length;
  return { name, now, before, trend: trendOf(now - before, standardError, false) };
}

function trendOf(difference, standardError, isHigherBetter) {
  const isChance = !(standardError > 0) || Math.abs(difference) <= SIGNIFICANCE * standardError;
  if (isChance) return Trend.SAME;
  return (difference > 0) === isHigherBetter ? Trend.BETTER : Trend.WORSE;
}
