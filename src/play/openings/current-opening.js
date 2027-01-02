import { state } from '../state.js';
import { OpeningBook } from './opening-book.js';

const BOOK_URL = 'openings.json';
const LOAD_ERROR = '<p style="padding:10px;background:#f8e7e3">Não consegui carregar a base de aberturas. Recarregue a página.</p>';

export let openingBook = OpeningBook.empty();

export async function loadOpeningBook() {
  try {
    openingBook = await OpeningBook.load(BOOK_URL);
  } catch (error) {
    console.error('base de aberturas', error);
    document.body.insertAdjacentHTML('afterbegin', LOAD_ERROR);
  }
}

/** { opening: [eco, nome] ou null, leftTheoryAt } da partida até a posição exibida. */
export const currentOpening = () => openingBook.identify(state.game.history(), state.startFen);

export const suggestBookMoves = () => openingBook.suggest(state.game, { isFromStart: !state.startFen });
