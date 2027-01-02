import { groupBy } from '../../shared/collections.js';
import { OTHER_OPENINGS, SCORE_GAP } from './opening-results.js';
import { MIN_GAMES_TO_JUDGE, tally } from './results.js';

/**
 * Recorte do relatório: { color: 'w', 'b' ou '', opening: '', 'lance:d4' (primeiro lance das brancas) ou 'nome:Defesa Petrov' }.
 */
export const NO_FOCUS = Object.freeze({ color: '', opening: '' });

const OpeningKey = {
  firstMove: game => `lance:${game.sans[0]}`,
  family: game => (game.o.fam === OTHER_OPENINGS ? null : `nome:${game.o.fam}`),
};

export const isFocused = ({ color, opening }) => Boolean(color || opening);

export const matchesFocus = (game, { color, opening }) =>
  (!color || game.color === color) && (!opening || Object.values(OpeningKey).some(keyOf => keyOf(game) === opening));

/** Opções do filtro, da mais jogada para a menos jogada: { firstMoves, families }, cada uma [{ key, name, count }]. */
export function openingOptions(games, { color }) {
  const mine = games.filter(game => !color || game.color === color);
  const options = keyOf => [...groupBy(mine, keyOf)]
    .map(([key, { length }]) => ({ key, name: key.slice(key.indexOf(':') + 1), count: length }))
    .sort((a, b) => b.count - a.count);
  return { firstMoves: options(OpeningKey.firstMove), families: options(OpeningKey.family) };
}

/** O primeiro lance em que o jogador rende bem menos do que no resto das partidas com a mesma cor, ou null. */
export function weakestFirstMove(games) {
  return ['w', 'b'].flatMap(color => {
    const mine = games.filter(game => game.color === color);
    return [...groupBy(mine, game => game.sans[0])].map(([firstMove, group]) => {
      const others = tally(mine.filter(game => !group.includes(game)));
      const results = tally(group);
      return { color, firstMove, games: group, results, others, pointsLost: (results.total * (others.score - results.score)) / 100 };
    });
  })
    .filter(({ results, others }) => Math.min(results.total, others.total) >= MIN_GAMES_TO_JUDGE && others.score - results.score >= SCORE_GAP)
    .sort((a, b) => b.pointsLost - a.pointsLost)[0] || null;
}
