import { byId } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { PIECE_NAMES, colorName, opponentOf } from '../../shared/pieces.js';
import { StorageKey, notifyDataSaved, writeFlag } from '../../shared/storage.js';
import { escapeHtml } from '../../shared/text.js';
import { isOpponentPlan, positionalPlan } from '../analysis/positional-plan.js';
import { scoredMovesFrom } from '../analysis/scored-moves.js';
import { areHintsBlocked, state } from '../state.js';
import { view } from '../view.js';

const MY_PLANS = 5;
const OPPONENT_PLANS = 2;
const PIECE_MOVES = 6;

const THINKING_ROUTINE = `<details class="check"><summary>Rotina de pensamento a cada lance</summary><ol>
    <li><b>O que mudou?</b> Que peça o oponente moveu e o que ela ataca agora?</li>
    <li><b>Xeques, capturas e ameaças</b>: primeiro as minhas, depois as dele.</li>
    <li><b>Segurança</b>: alguma peça minha está solta (sem defesa)?</li>
    <li><b>Plano</b>: qual é a minha pior peça? Onde está o rei adversário? Para onde aponta minha cadeia de peões?</li>
    <li><b>Checagem final</b>: antes de clicar, "se eu jogar isso, qual a melhor resposta dele?"</li></ol></details>`;

export const positionPlanTab = {
  html() {
    if (!state.isPlanVisible) return `${headerHtml()}<p class="muted small">As casas possíveis aparecem todas em cinza no tabuleiro.</p>`;
    return [headerHtml(), state.selected ? selectedPieceHtml() : selectionHint(), myPlanHtml(), opponentPlanHtml(), THINKING_ROUTINE].join('');
  },
  bind() {
    byId('plantoggle').onclick = () => {
      state.isPlanVisible = !state.isPlanVisible;
      writeFlag(StorageKey.SHOW_PLAN, state.isPlanVisible);
      notifyDataSaved();
      view.board();
      view.panels();
      byId('plantoggle').focus();
    };
  },
};

function headerHtml() {
  const [label, action] = state.isPlanVisible
    ? ['Planos e cores das casas possíveis', 'Esconder']
    : ['Planos e cores escondidos', 'Mostrar'];
  return `<div class="eng-head" style="margin-bottom:10px"><span class="muted small">${label}</span><button class="btn sm" id="plantoggle" aria-expanded="${state.isPlanVisible}">${action}</button></div>`;
}

const selectionHint = () => '<p class="muted small hint-sel">Dica: clique numa peça para ver para onde ela deve ir e por quê.</p>';

function selectedPieceHtml() {
  const { type } = state.game.get(state.selected);
  return `<div class="card piece-card"><h4>${PIECE_NAMES[type]} em ${state.selected}: para onde ir?</h4>${pieceMovesHtml()}</div>`;
}

function pieceMovesHtml() {
  const moves = scoredMovesFrom(state.selected);
  if (!moves.length) return '<p class="muted">Esta peça não tem lances legais.</p>';
  if (areHintsBlocked()) return '<p class="muted">Modo treino ativo: clique em "Mostrar dica" para ver a avaliação das casas.</p>';
  const items = moves.slice(0, PIECE_MOVES).map(({ move, quality, reasons }) =>
    `<li class="h-${quality}"><b>${figurineMove(move.san)}</b> <span>${reasons.slice(0, 3).map(escapeHtml).join(' · ') || 'Lance neutro'}</span></li>`);
  return `<ul class="plist">${items.join('')}</ul><p class="muted small">Pontos no tabuleiro: <span class="lg good"></span> bons · <span class="lg ok"></span> neutros · <span class="lg bad"></span> perdem material</p>`;
}

function myPlanHtml() {
  const plans = positionalPlan(state.game, state.myColor).slice(0, MY_PLANS);
  const empty = '<p class="muted">Posição equilibrada sem desequilíbrios claros. Siga os princípios: desenvolva, roque, controle o centro e procure a pior peça para melhorar.</p>';
  const items = plans.map(({ title, text, tag }) =>
    `<div class="plan"><div><b>${escapeHtml(title)}</b> <em class="tag">${tag}</em><p>${escapeHtml(text)}</p></div></div>`);
  return `<h4 class="sec">Plano sugerido para você (${colorName(state.myColor)})</h4>${items.join('') || empty}`;
}

function opponentPlanHtml() {
  const plans = positionalPlan(state.game, opponentOf(state.myColor), { isForOpponent: true })
    .filter(isOpponentPlan)
    .slice(0, OPPONENT_PLANS);
  if (!plans.length) return '';
  const items = plans.map(({ title, text }) =>
    `<div class="plan opp"><div><b>${escapeHtml(title)}</b><p>${escapeHtml(text)}</p></div></div>`);
  return `<h4 class="sec">O que o oponente provavelmente quer</h4>${items.join('')}`;
}
