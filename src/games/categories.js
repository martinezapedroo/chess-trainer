/** Códigos gravados nas partidas. Mudar um valor aqui invalida os relatórios já salvos. */

export const MistakeCategory = Object.freeze({
  MATE: 'mate',
  HANGING_PIECE: 'solta',
  FREE_CAPTURE: 'gratis',
  TACTIC_ALLOWED: 'contra',
  TACTIC_MISSED: 'golpe',
  OPENING: 'abertura',
  ENDGAME: 'final',
  HARD: 'dificil', // pedia um cálculo mais longo: não vira exercício
});

/** Detalhe de um erro com mate (os de tática usam os nomes de Motif). */
export const MISSED_MATE = 'perdido';
export const BACK_RANK_MATE = 'fileira';

export const Motif = Object.freeze({ DISCOVERED: 'descoberto', FORK: 'garfo', PIN: 'cravada', SKEWER: 'espeto' });

export const FactCategory = Object.freeze({ MISSED_WIN: 'vantagem', LOST_ON_TIME: 'tempo', LATE_CASTLING: 'rei' });

export const Phase = Object.freeze({ OPENING: 'abertura', MIDDLEGAME: 'meio', ENDGAME: 'final' });

export const Result = Object.freeze({ WIN: 'v', DRAW: 'e', LOSS: 'd', UNKNOWN: '?' });

export const Ending = Object.freeze({ MATE: 'mate', TIME: 'tempo', RESIGNATION: 'desistencia', DRAW: 'empate', UNKNOWN: '' });

export function resultFor(pgnResult, color) {
  if (pgnResult === '*') return Result.UNKNOWN;
  if (pgnResult === '1/2-1/2') return Result.DRAW;
  return (pgnResult === '1-0') === (color === 'w') ? Result.WIN : Result.LOSS;
}

export const isImportant = mistake => mistake.cat !== MistakeCategory.HARD;
export const importantMistakes = game => game.r.errs.filter(isImportant);

/** O erro deixou uma chance para o adversário (e não uma chance minha que passou). */
export const isOpponentChance = ({ cat, sub }) =>
  cat === MistakeCategory.HANGING_PIECE || cat === MistakeCategory.TACTIC_ALLOWED
  || (cat === MistakeCategory.MATE && sub !== MISSED_MATE);
