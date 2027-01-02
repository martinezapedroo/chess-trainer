import { byId } from '../../shared/dom.js';
import { Tab, state } from '../state.js';
import { gameTab } from './game-tab.js';
import { openingPlanTab } from './opening-plan-tab.js';
import { positionPlanTab } from './position-plan-tab.js';

/** Cada aba tem html(aberturaAtual) e bind(), que liga os botões depois de desenhada. */
const TABS = { [Tab.POSITION]: positionPlanTab, [Tab.OPENING]: openingPlanTab, [Tab.GAME]: gameTab };

export function renderTabs(opening) {
  document.querySelectorAll('.tab').forEach(button => button.classList.toggle('on', button.dataset.tab === state.tab));
  const tab = TABS[state.tab];
  byId('tabbody').innerHTML = tab.html(opening);
  tab.bind();
}
