import { signOf } from '../../shared/evaluation.js';
import { colorName } from '../../shared/pieces.js';

/** Textos da avaliação na aba Jogar, sempre do ponto de vista das brancas. */
export function formatScore({ cp, mate }) {
  if (mate != null) return `${mate > 0 ? '+' : '−'}M${Math.abs(mate)}`;
  return signOf(cp) + Math.abs(cp / 100).toFixed(1);
}

const ADVANTAGE_LEVELS = [
  { below: 90, text: (side, you) => `${side} um pouco melhores${you}.` },
  { below: 200, text: (side, you, pawns) => `${side} claramente melhores${you}: vantagem de cerca de ${pawns} peão.` },
  { below: 450, text: (side, you) => `${side} com grande vantagem${you} (≈ uma peça menor a mais).` },
  { below: Infinity, text: (side, you) => `${side} ganhando${you}.` },
];
const BALANCED_LIMIT = 35;

export function explainScore({ cp, mate }, myColor) {
  if (mate === 0) return 'Xeque-mate.';
  const leader = (mate ?? cp) > 0 ? 'w' : 'b';
  const isMine = leader === myColor;
  if (mate != null) {
    const moves = Math.abs(mate);
    return `${colorName(leader)} têm mate forçado em ${moves} lance${moves > 1 ? 's' : ''}${isMine ? ' (você!)' : ''}.`;
  }
  const advantage = Math.abs(cp);
  if (advantage < BALANCED_LIMIT) return 'Posição equilibrada.';
  const level = ADVANTAGE_LEVELS.find(({ below }) => advantage < below);
  return level.text(colorName(leader), isMine ? ' (você)' : '', (advantage / 100).toFixed(1));
}
