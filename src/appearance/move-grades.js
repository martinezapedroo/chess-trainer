import { byId } from '../shared/dom.js';
import { StorageKey, notifyDataSaved, onDataLoaded, readFlag, writeFlag } from '../shared/storage.js';

const HIDDEN_CLASS = 'no-grade';

/** Os selos de avaliação dos lances (★, ?!, ?, ??) estão visíveis? */
export const areMoveGradesVisible = () => !document.body.classList.contains(HIDDEN_CLASS);

export function enableMoveGradesToggle() {
  const checkbox = byId('grade-on');
  const apply = isVisible => {
    document.body.classList.toggle(HIDDEN_CLASS, !isVisible);
    checkbox.checked = isVisible;
    writeFlag(StorageKey.GRADE_MOVES, isVisible);
  };
  apply(readFlag(StorageKey.GRADE_MOVES, true));
  checkbox.onchange = () => {
    apply(checkbox.checked);
    notifyDataSaved();
  };
  onDataLoaded(() => {
    const isVisible = readFlag(StorageKey.GRADE_MOVES, areMoveGradesVisible());
    if (isVisible !== areMoveGradesVisible()) apply(isVisible);
  });
}
