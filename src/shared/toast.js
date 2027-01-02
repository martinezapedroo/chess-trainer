import { byId } from './dom.js';

const DEFAULT_DURATION = 5200;
const DURATION_WITH_ACTION = 8000;
let hideTimer = null;

/** action: { label, fn } mostra um botão no aviso. */
export function showToast(message, { kind, action, duration } = {}) {
  const toast = byId('toast');
  const hide = () => toast.classList.remove('on');
  toast.textContent = message;
  toast.className = kind ? `on t-${kind}` : 'on';
  clearTimeout(hideTimer);
  if (action) {
    toast.append(' ', createActionButton(action, hide));
    toast.classList.add('act');
  }
  hideTimer = setTimeout(hide, duration ?? (action ? DURATION_WITH_ACTION : DEFAULT_DURATION));
}

function createActionButton({ label, fn }, hide) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'toast-act';
  button.textContent = label;
  button.onclick = () => {
    clearTimeout(hideTimer);
    hide();
    fn();
  };
  return button;
}
