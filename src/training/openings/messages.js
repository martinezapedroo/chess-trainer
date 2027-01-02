import { figurineMove, figurineText } from '../../shared/notation.js';
import { escapeHtml } from '../../shared/text.js';

/** Textos da conversa com o usuário durante uma linha: { kind, html }. */

const MISTAKE_NOTE = /^ERRO/;
const REVEALING_ATTEMPTS = 3;

export const noteHtml = text => figurineText(escapeHtml(text));
const bold = san => `<b>${figurineMove(san)}</b>`;
const dashNote = note => (note ? ` — ${noteHtml(note)}` : '');

export const isMistakeNote = note => MISTAKE_NOTE.test(note);

export const learningIntro = { kind: 'info', html: 'Fase 1, <b>Aprender</b>: siga a seta verde. Cada lance vem com a explicação.' };
export const practiceIntro = { kind: 'info', html: 'Fase 2, <b>Praticar</b>: agora sem ajuda. Se errar, o lance volta e você tenta de novo.' };

export const explainedOpponentMove = (san, note) => ({
  kind: isMistakeNote(note) ? 'warn' : 'opp',
  html: `<b>Oponente: ${figurineMove(san)}</b>${dashNote(note)}`,
});

export const plainOpponentMove = san => ({ kind: 'opp', html: `Oponente jogou ${bold(san)}. Sua vez.` });

/** Mantém acima da instrução o que o oponente acabou de jogar. */
export function nextMoveInstruction(san, note, previousMessage) {
  const isAboutOpponent = ['opp', 'warn'].includes(previousMessage?.kind);
  const context = isAboutOpponent ? `${previousMessage.html}<hr>` : '';
  const reason = note ? `<br><span class="why">${noteHtml(note)}</span>` : '';
  return { kind: 'learn', html: `${context}Sua vez: jogue ${bold(san)}.${reason}` };
}

export const learnedMove = (san, note) => ({ kind: 'ok', html: `✓ ${bold(san)}${dashNote(note)}` });
export const correctMove = san => ({ kind: 'ok', html: `✓ Correto: ${bold(san)}` });

export const wrongMoveWhileLearning = (san, expectedSan) => ({
  kind: 'bad',
  html: `✗ ${bold(san)} não é o lance da linha. O correto é ${bold(expectedSan)}: siga a seta verde.`,
});

export function wrongMoveWhilePracticing(san, attempts) {
  const help = attempts < 2 ? 'Tente de novo.' : attempts < REVEALING_ATTEMPTS ? 'Dica: a peça certa está destacada.' : 'Siga a seta.';
  return { kind: 'bad', html: `✗ ${bold(san)} não é o lance desta linha. Voltando… ${help}` };
}
