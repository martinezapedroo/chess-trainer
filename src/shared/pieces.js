export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAMES = { p: 'Peão', n: 'Cavalo', b: 'Bispo', r: 'Torre', q: 'Dama', k: 'Rei' };
export const PIECES_WITH_ARTICLE = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };

const PIECE_SYMBOLS = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
const TEXT_PRESENTATION = '\uFE0E'; // impede que o celular troque o símbolo por um emoji

export const PIECE_TYPE_BY_SYMBOL = Object.fromEntries(
  Object.entries(PIECE_SYMBOLS).map(([type, symbol]) => [symbol, type]),
);

export const pieceSymbol = type => PIECE_SYMBOLS[type] + TEXT_PRESENTATION;
export const pieceClass = color => `pc ${color === 'w' ? 'pw' : 'pb'}`;

export const opponentOf = color => (color === 'w' ? 'b' : 'w');
export const colorName = color => (color === 'w' ? 'Brancas' : 'Pretas');
export const lowerColorName = color => colorName(color).toLowerCase();
