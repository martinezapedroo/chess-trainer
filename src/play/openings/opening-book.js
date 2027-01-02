import { Chess } from '../../chess/chess.js';
import { MOVE_POPULARITY } from '../../data/move-popularity.js';
import { positionKey } from '../../shared/position.js';
import { translateOpening } from './opening-names.js';

const MAX_SUGGESTIONS = 7;
const UNLISTED_PERCENTAGE = 0.3;
const NAMING_PLIES = 24;

/**
 * Base de aberturas do Lichess.
 * names: posição → [código ECO, nome]; tree: posição → [[lance, número de linhas]].
 */
export class OpeningBook {
  #names;
  #tree;

  constructor({ n: names, t: tree }) {
    this.#names = names;
    this.#tree = tree;
  }

  static async load(url) {
    const response = await fetch(url);
    return new OpeningBook(await response.json());
  }

  static empty() {
    return new OpeningBook({ n: {}, t: {} });
  }

  nameAt(fen) {
    return this.#names[positionKey(fen)] || null;
  }

  isKnown(fen) {
    const key = positionKey(fen);
    return Boolean(this.#names[key] || this.#tree[key]);
  }

  hasMove(fen, san) {
    return this.#continuations(fen).some(([move]) => move === san);
  }

  #continuations(fen) {
    return this.#tree[positionKey(fen)] || [];
  }

  /** O nome mais profundo da partida e o lance em que ela saiu da teoria (ou null). */
  identify(sans, startFen) {
    const game = startFen ? new Chess(startFen) : new Chess();
    let opening = startFen ? this.nameAt(startFen) : null;
    let leftTheoryAt = null;
    sans.forEach((san, index) => {
      game.move(san);
      opening = this.nameAt(game.fen()) || opening;
      if (leftTheoryAt === null && !this.isKnown(game.fen())) leftTheoryAt = index + 1;
    });
    return { opening, leftTheoryAt };
  }

  /** Nome traduzido da abertura de uma partida guardada e o lance em que ele apareceu. */
  describe(sans) {
    const game = new Chess();
    let description = { fam: 'Outras', varr: '', ply: 0 }; // formato gravado em cada partida
    sans.slice(0, NAMING_PLIES).forEach((san, index) => {
      game.move(san);
      const opening = this.nameAt(game.fen());
      if (!opening) return;
      const { family, variation } = translateOpening(opening[opening.length - 1]);
      description = { fam: family, varr: variation, ply: index + 1 };
    });
    return description;
  }

  /**
   * Lances da teoria na posição: [{ san, share, isMeasured, percentage, leadsTo }].
   * isMeasured: a porcentagem vem de partidas online; senão, share é só o peso na teoria.
   */
  suggest(game, { isFromStart }) {
    const popularity = isFromStart ? MOVE_POPULARITY[game.history().join(' ')] : null;
    const legalMoves = new Set(game.moves());
    const moves = this.#collect(game.fen(), popularity).filter(({ san }) => legalMoves.has(san));
    return withShares(moves, Boolean(popularity))
      .map(move => ({ ...move, leadsTo: this.#nameAfter(game, move.san) }))
      .slice(0, MAX_SUGGESTIONS);
  }

  #collect(fen, popularity) {
    const moves = new Map(this.#continuations(fen).map(([san, lines]) => [san, { san, lines, percentage: UNLISTED_PERCENTAGE }]));
    Object.entries(popularity || {}).forEach(([san, percentage]) => {
      moves.set(san, { san, lines: 0, ...moves.get(san), percentage });
    });
    return [...moves.values()];
  }

  #nameAfter(game, san) {
    game.move(san);
    const opening = this.nameAt(game.fen());
    game.undo();
    return opening && opening[1];
  }
}

function withShares(moves, isMeasured) {
  const weightOf = ({ percentage, lines }) => (isMeasured ? percentage : Math.sqrt(lines));
  const total = moves.reduce((sum, move) => sum + weightOf(move), 0);
  return moves
    .map(move => ({ ...move, isMeasured, weight: weightOf(move) }))
    .sort((a, b) => b.weight - a.weight)
    .map(move => ({ ...move, share: move.weight / total }));
}
