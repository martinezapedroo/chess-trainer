import { byId, isTextField } from '../shared/dom.js';
import { isModeActive } from './navigation.js';

/**
 * Botões e setas do teclado que andam pelos lances, iguais em todos os treinos.
 * ids: { back, forward, flip, leave }; actions: { step(direction), flip(), leave(), isEnabled() }.
 */
export function enableTrainingControls(mode, ids, { step, flip, leave, isEnabled = () => true }) {
  byId(ids.back).onclick = () => step(-1);
  byId(ids.forward).onclick = () => step(1);
  byId(ids.flip).onclick = flip;
  byId(ids.leave).onclick = leave;
  document.addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction || !isModeActive(mode) || !isEnabled() || isTextField(event.target)) return;
    event.preventDefault();
    step(direction);
  });
}

export function updateStepButtons(ids, canStep) {
  byId(ids.back).disabled = !canStep(-1);
  byId(ids.forward).disabled = !canStep(1);
}
