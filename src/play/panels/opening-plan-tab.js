import { figurineText } from '../../shared/notation.js';
import { colorName } from '../../shared/pieces.js';
import { escapeHtml } from '../../shared/text.js';
import { findOpeningPlan } from '../openings/opening-names.js';
import { state } from '../state.js';

export const openingPlanTab = {
  html({ opening }) {
    if (!opening) return '<p class="muted">Jogue alguns lances para ver os planos típicos da abertura.</p>';
    const plan = findOpeningPlan(opening[1]);
    return plan ? planHtml(plan) : '<p class="muted">Ainda não há planos escritos para esta abertura. Use a aba "Plano da posição", que funciona em qualquer posição.</p>';
  },
  bind() {},
};

const richText = text => figurineText(escapeHtml(text));

const list = (title, items, className) =>
  `<h4 class="sec">${title}</h4><ul class="${className}">${items.map(item => `<li>${richText(item)}</li>`).join('')}</ul>`;

function planHtml({ pt: name, idea, key, traps, w: whitePlans, b: blackPlans }) {
  const [mine, theirs] = state.myColor === 'w' ? [whitePlans, blackPlans] : [blackPlans, whitePlans];
  const structure = key ? `<p class="keyl"><b>Estrutura e casas-chave:</b> ${richText(key)}</p>` : '';
  return [
    `<div class="card"><h4>${escapeHtml(name)}</h4><p>${richText(idea)}</p>${structure}</div>`,
    list(`Seus planos (${colorName(state.myColor)})`, mine, 'bul'),
    list('O que o oponente busca', theirs, 'bul opp'),
    traps?.length ? list('Armadilhas e erros comuns', traps, 'bul warn') : '',
  ].join('');
}
