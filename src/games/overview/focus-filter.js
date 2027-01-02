import { escapeHtml } from '../../shared/text.js';
import { plainFigurineMove } from '../../shared/notation.js';
import { isFocused, openingOptions } from '../statistics/focus.js';

const COLORS = [['', 'As duas cores'], ['w', 'Brancas'], ['b', 'Pretas']];

export const filterButton = (attribute, label, isSelected) =>
  `<button class="btn sm ${isSelected ? 'soft' : ''}" ${attribute} aria-pressed="${isSelected}">${label}</button>`;

/** Filtros de cor e de abertura; valem para o relatório inteiro. */
export function focusFilter({ focus, periodGames }) {
  const { firstMoves, families } = openingOptions(periodGames, focus);
  const option = ({ key, name, count }, label) => `<option value="${escapeHtml(key)}" ${key === focus.opening ? 'selected' : ''}>${label(name)} (${count})</option>`;
  return `<div class="gwho" role="group" aria-label="Cor" style="margin-top:0">${COLORS.map(([color, label]) => filterButton(`data-ocolor="${color}"`, label, color === focus.color)).join('')}</div>
    <div class="gwho" style="margin-top:0"><select class="sel" id="oopening" aria-label="Abertura"><option value="">Todas as aberturas</option>
      <optgroup label="Primeiro lance das brancas">${firstMoves.map(each => option(each, san => `1.${plainFigurineMove(san)}`)).join('')}</optgroup>
      <optgroup label="Abertura">${families.map(each => option(each, escapeHtml)).join('')}</optgroup></select>
      ${isFocused(focus) ? '<button class="linkbtn" id="oclear">Limpar filtros</button>' : ''}</div>`;
}
