const LOGISTIC_SLOPE = -0.00368208; // curva usada pelo Lichess
const MATE_DISPLAY_THRESHOLD = 9000;
const MATE_BASE = 10000;

/** Acima disto, a diferença entre duas avaliações já não muda a chance de pontuar nos exercícios. */
export const TRAINING_LIMIT = 1000;

/** Até esta perda (em pontos percentuais), outro lance também é aceito como bom nos exercícios. */
export const ACCEPTED_LOSS = 4;

/** Chance de pontuar (0 a 100) para quem tem a avaliação dada, em centipeões. */
export function winChance(centipawns, limit = 1500) {
  const clamped = Math.max(-limit, Math.min(limit, centipawns));
  return 100 / (1 + Math.exp(LOGISTIC_SLOPE * clamped));
}

export const isAcceptableLoss = (best, played) =>
  winChance(best, TRAINING_LIMIT) - winChance(played, TRAINING_LIMIT) <= ACCEPTED_LOSS;

/** Transforma a pontuação do motor ({cp, mate}) em um só número; mates mais curtos valem mais. */
export function scoreToCentipawns({ cp, mate }) {
  if (mate == null) return cp;
  return (mate > 0 ? MATE_BASE : -MATE_BASE) - mate * 10;
}

export const fromPerspective = (centipawns, color) => (color === 'w' ? centipawns : -centipawns);

export const signOf = value => (value > 0 ? '+' : value < 0 ? '−' : '');

const LONG_MATE_LABELS = { winning: 'mate a seu favor', losing: 'mate contra você' };
export const SHORT_MATE_LABELS = { winning: 'mate', losing: 'leva mate' };

export function formatEvaluation(centipawns, mateLabels = LONG_MATE_LABELS) {
  if (Math.abs(centipawns) > MATE_DISPLAY_THRESHOLD) return centipawns > 0 ? mateLabels.winning : mateLabels.losing;
  return signOf(centipawns) + (Math.abs(centipawns) / 100).toFixed(1).replace('.', ',');
}
