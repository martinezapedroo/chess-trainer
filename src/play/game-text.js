import { Chess } from '../chess/chess.js';

const FEN_PATTERN = /^[rnbqkpRNBQKP1-8/]+ [wb] /;

/** Lê um FEN ou PGN: { line, startFen }. Lança erro quando o texto não é uma partida nem uma posição. */
export function parseGameText(text) {
  const game = new Chess();
  const standardFen = game.fen();
  let line = [];
  if (FEN_PATTERN.test(text)) {
    game.load(text);
  } else {
    game.loadPgn(text);
    line = game.history();
    while (game.undo());
  }
  const startFen = game.fen() === standardFen ? null : game.fen();
  const isStandardPosition = text.startsWith(standardFen.split(' ')[0]);
  if (!line.length && !startFen && !isStandardPosition) throw new Error('O texto não tem lances');
  return { line, startFen };
}
