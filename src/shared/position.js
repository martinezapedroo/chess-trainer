import { Chess } from '../chess/chess.js';

/** Identifica a posição sem os contadores de lances do FEN. */
export const positionKey = fen => fen.split(' ').slice(0, 4).join(' ');

export const moveToUci = move => move.from + move.to + (move.promotion || '');

export const uciToMoveInput = uci => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

/** Joga o lance e o devolve, ou devolve null quando ele não é válido na posição. */
export function tryPlay(game, move) {
  try {
    return game.move(move);
  } catch (error) {
    return null;
  }
}

/** Descreve um lance UCI na posição do FEN, sem alterar nenhuma partida em andamento. */
export const moveFromUci = (fen, uci) => (!uci || uci === '(none)' ? null : tryPlay(new Chess(fen), uciToMoveInput(uci)));

/** Converte a linha do motor em lances, parando no primeiro que não for válido. */
export function movesFromUciLine(fen, uciLine, limit = uciLine.length) {
  const game = new Chess(fen);
  const moves = [];
  for (const uci of uciLine.slice(0, limit)) {
    const move = tryPlay(game, uciToMoveInput(uci));
    if (!move) break;
    moves.push(move);
  }
  return moves;
}

export const sansFromUciLine = (fen, uciLine, limit) => movesFromUciLine(fen, uciLine, limit).map(move => move.san);

export function gameFromSans(sans, startFen) {
  const game = startFen ? new Chess(startFen) : new Chess();
  sans.forEach(san => game.move(san));
  return game;
}

/** Posições da partida, uma por lance; a primeira é a inicial. */
export function positionsFromSans(sans) {
  const game = new Chess();
  const positions = [{ fen: game.fen(), last: null }];
  sans.forEach(san => {
    const { from, to } = game.move(san);
    positions.push({ fen: game.fen(), last: { from, to } });
  });
  return positions;
}

/** Lance do usuário entre duas casas. Nos treinos, todo peão promovido vira dama. */
export const findUserMove = (game, from, to) =>
  game.moves({ square: from, verbose: true })
    .find(move => move.to === to && (!move.promotion || move.promotion === 'q')) || null;
