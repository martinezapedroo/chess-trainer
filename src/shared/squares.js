export const FILES = 'abcdefgh';

export const squareName = (fileIndex, rank) => FILES[fileIndex] + rank;

/** 'e4' → [4, 4]: índice da coluna (0 a 7) e fileira (1 a 8). */
export const squareCoordinates = square => [FILES.indexOf(square[0]), Number(square[1])];

export const isLightSquare = square => {
  const [fileIndex, rank] = squareCoordinates(square);
  return (fileIndex + rank) % 2 === 1;
};

/** Fileira contada a partir do lado de quem joga: a primeira das pretas é a 8. */
export const relativeRank = (rank, color) => (color === 'w' ? rank : 9 - rank);

/** Direção em que os peões de uma cor andam. */
export const pawnDirection = color => (color === 'w' ? 1 : -1);

/** As 64 casas na ordem em que aparecem na tela, da esquerda para a direita e de cima para baixo. */
export function squaresInViewOrder(flipped) {
  return Array.from({ length: 64 }, (_, index) => {
    const column = index % 8;
    const row = Math.floor(index / 8);
    return flipped ? squareName(7 - column, row + 1) : squareName(column, 8 - row);
  });
}
