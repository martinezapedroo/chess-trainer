import { byId } from '../shared/dom.js';
import { StorageKey, readText, writeText } from '../shared/storage.js';

export const Mode = Object.freeze({ PLAY: 'play', OPENINGS: 'trainer', TACTICS: 'tactics', MIDDLEGAME: 'middle', GAMES: 'games' });

const TRAINING_MODES = [Mode.OPENINGS, Mode.TACTICS, Mode.MIDDLEGAME];
const MODES_WITH_OWN_SCREEN = [...TRAINING_MODES, Mode.GAMES];
const MODE_CHANGE = 'modechange';

const bodyClass = mode => `mode-${mode}`;

export const isModeActive = mode => (mode === Mode.PLAY
  ? !MODES_WITH_OWN_SCREEN.some(isModeActive)
  : document.body.classList.contains(bodyClass(mode)));

export const onModeChange = (mode, listener) => document.addEventListener(MODE_CHANGE, event => {
  if (event.detail === mode) listener();
});

export function setMode(mode) {
  const isTraining = TRAINING_MODES.includes(mode);
  MODES_WITH_OWN_SCREEN.forEach(each => document.body.classList.toggle(bodyClass(each), each === mode));
  document.querySelectorAll('.mode-btn').forEach(button => {
    const isPressed = button.dataset.mode ? button.dataset.mode === mode : isTraining;
    button.classList.toggle('on', isPressed);
    button.setAttribute('aria-pressed', isPressed);
  });
  byId('submodes').hidden = !isTraining;
  if (isTraining) writeText(StorageKey.LAST_TRAINING, mode);
  document.dispatchEvent(new CustomEvent(MODE_CHANGE, { detail: mode }));
}

function lastTrainingMode() {
  const saved = readText(StorageKey.LAST_TRAINING);
  return TRAINING_MODES.includes(saved) ? saved : Mode.OPENINGS;
}

export function enableNavigation() {
  document.querySelectorAll('.mode-btn').forEach(button => {
    button.onclick = () => setMode(button.dataset.mode || lastTrainingMode());
  });
}
