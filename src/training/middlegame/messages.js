import { formatEvaluation } from '../../shared/evaluation.js';
import { figurineText } from '../../shared/notation.js';

/** Respostas ao plano e aos lances do usuário: { kind, html }. */

const bold = san => `<b>${figurineText(san)}</b>`;

export const wrongPlanMessage = plan => ({ kind: 'bad', html: `✗ ${figurineText(plan.w)} <b>Escolha outro plano.</b>` });
export const rightPlanMessage = plan => ({ kind: 'ok', html: `✓ ${figurineText(plan.w)} <b>Agora jogue o primeiro lance desse plano.</b>` });

export const alternativeMessage = (san, planSan) => ({
  kind: 'ok', html: `✓ ${bold(san)} também é bom. O plano principal segue com ${bold(planSan)}.`,
});

export const wrongMoveMessage = (san, before, after) => ({
  kind: 'bad',
  html: `✗ ${bold(san)} não ajuda: sua posição cai de ${formatEvaluation(before)} para ${formatEvaluation(after)}. <b>Tente outro lance.</b>`,
});

export function planMoveMessage({ m: planSan, w: reason, err: opponentMistake }, alternativeSan) {
  const alternative = alternativeSan ? `${bold(alternativeSan)} também é bom. O plano segue com ` : '';
  const punished = opponentMistake ? ' <b>Você puniu uma imprecisão.</b>' : '';
  return { kind: 'ok', html: `✓ ${alternative}${bold(planSan)}: ${figurineText(reason)}${punished}` };
}

export const opponentReplyMessage = (previous, san) => ({
  kind: 'ok', html: `${previous.html}<hr>O adversário jogou ${bold(san)}. Sua vez.`,
});
