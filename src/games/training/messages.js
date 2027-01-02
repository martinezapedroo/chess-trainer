import { formatEvaluation } from '../../shared/evaluation.js';
import { figurineText } from '../../shared/notation.js';
import { isOpponentChance } from '../categories.js';
import { reasonsSentence } from '../game-text.js';

/** Respostas ao lance do usuário no treino com as próprias partidas. */

const bold = san => `<b>${figurineText(san)}</b>`;

export const checkingMessage = san => ({ kind: 'info', html: `Conferindo ${bold(san)}…` });

/** Explica o estrago sem entregar a resposta. */
export function gameMoveMessage(mistake) {
  const damage = isOpponentChance(mistake)
    ? `ele ${figurineText(mistake.txt)}`
    : `a posição foi de ${formatEvaluation(mistake.b)} para ${formatEvaluation(mistake.a)}.`;
  return `${bold(mistake.san)} foi o lance da partida: ${damage}`;
}

export const drawMessage = san => `${bold(san)} empata a partida.`;
export const unknownMessage = san => `Não consegui avaliar ${bold(san)}. Procure o melhor lance da posição.`;
export const stillWinningMessage = san => `${bold(san)} continua ganhando, mas aqui havia mate.`;

export const weakMoveMessage = ({ san, replySan, danger, evaluation, bestEvaluation }) =>
  `${bold(san)} ainda não resolve: ele responde ${bold(replySan)}${danger ? `, que ${figurineText(danger)}` : ''}. A posição fica em ${formatEvaluation(evaluation)}; o melhor lance leva a ${formatEvaluation(bestEvaluation)}.`;

const praise = (san, reasons) =>
  `✓ ${bold(san)}${reasons.length ? ` ${figurineText(reasonsSentence(reasons))}` : ' deixa a posição melhor, sem golpe imediato.'}`;

export const thinkingMessage = (san, reasons) => ({ kind: 'ok', html: `${praise(san, reasons)} Ele está respondendo…` });

export const answerMessage = ({ san, reasons, replySan, isMate }) => ({
  kind: 'ok',
  html: `${praise(san, reasons)} Ele respondeu ${bold(replySan)}. <b>${isMate ? 'Continue até o mate.' : 'E agora?'}</b>`,
});
