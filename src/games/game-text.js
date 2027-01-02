import { formatEvaluation } from '../shared/evaluation.js';
import { figurineText, plyLabel } from '../shared/notation.js';
import { escapeHtml, joinWithAnd } from '../shared/text.js';
import { Ending, FactCategory, Result, isOpponentChance } from './categories.js';

/** Textos sobre uma partida, seus erros e seus fatos. */

export const RESULT_LETTERS = { [Result.WIN]: 'V', [Result.LOSS]: 'D', [Result.DRAW]: 'E', [Result.UNKNOWN]: '–' };
export const RESULT_NAMES = { [Result.WIN]: 'Vitória', [Result.LOSS]: 'Derrota', [Result.DRAW]: 'Empate', [Result.UNKNOWN]: 'Sem resultado' };
const ENDING_PHRASES = { [Ending.MATE]: 'por xeque-mate', [Ending.TIME]: 'por tempo', [Ending.RESIGNATION]: 'por desistência' };

const MISSED_WIN_PHRASES = {
  empate: 'a partida acabou empatada',
  tempo: 'perdeu no relógio, ainda com vantagem',
  erro: 'perdeu a partida',
};

const FACT_PHRASES = {
  [FactCategory.MISSED_WIN]: (opponent, { peak, how }) => `Você chegou a ${formatEvaluation(peak)} contra ${opponent} e ${MISSED_WIN_PHRASES[how]}.`,
  [FactCategory.LOST_ON_TIME]: (opponent, { ev }) => `O tempo acabou contra ${opponent} com a posição em ${formatEvaluation(ev)}.`,
  [FactCategory.LATE_CASTLING]: opponent => `Contra ${opponent}, seu rei ainda não tinha feito o roque no lance 14, com as damas no tabuleiro.`,
};

export const opponentName = game => (game.color === 'w' ? game.black : game.white) || 'Adversário';

export function dateText({ date }) {
  const match = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(date || '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function resultText({ r: report, end }) {
  const isDecided = report.res === Result.WIN || report.res === Result.LOSS;
  return RESULT_NAMES[report.res] + (isDecided && ENDING_PHRASES[end] ? ` ${ENDING_PHRASES[end]}` : '');
}

/** '12...Cf6': o lance com o número dele na partida. */
export const numberedMove = (ply, san) => figurineText(plyLabel(ply) + san);

export function describeMistake(mistake) {
  const { ply, san, best, txt: explanation, b: before, a: after } = mistake;
  const text = explanation || `deixou a posição cair de ${formatEvaluation(before)} para ${formatEvaluation(after)}. Melhor era ${best}.`;
  const better = explanation && isOpponentChance(mistake) ? ` Melhor era <b>${figurineText(best)}</b>.` : '';
  return `Em <b>${numberedMove(ply, san)}</b>, você ${figurineText(text)}${better}`;
}

export const describeFact = ({ game, fact }) => FACT_PHRASES[fact.cat](escapeHtml(opponentName(game)), fact);

/** ['ataca x', 'protege y'] → 'ataca x e protege y.' */
export const reasonsSentence = reasons => (reasons.length ? `${joinWithAnd(reasons)}.` : '');
