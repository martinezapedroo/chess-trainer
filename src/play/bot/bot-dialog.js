import { byId } from '../../shared/dom.js';
import { StorageKey, notifyDataSaved, onDataLoaded, readObject, writeObject } from '../../shared/storage.js';
import { escapeHtml } from '../../shared/text.js';
import { parseGameText } from '../game-text.js';
import { BOT_LEVELS, hasGame, moveNumberOfPly, state } from '../state.js';
import { startBotGame } from './bot-game.js';

const Source = Object.freeze({ PRESET: 'preset', CURRENT: 'current', START: 'start', TEXT: 'fen' });

/** O que foi escolhido da última vez; os nomes dos campos são o formato gravado. */
const preferences = { level: 1, color: 'turn', hide: true };
const loadPreferences = () => Object.assign(preferences, readObject(StorageKey.BOT));
loadPreferences();
onDataLoaded(loadPreferences);

/** preset: posição vinda de um treino, { sans, color, name }. */
export function openBotDialog(preset = null) {
  const dialog = byId('botdlg');
  dialog.innerHTML = dialogHtml(preset);
  dialog.hidden = false;
  bindDialog(dialog, preset);
  dialog.querySelector('input:checked')?.focus({ preventScroll: true });
}

const option = ({ name, value, label, isChecked, isDisabled }) =>
  `<label class="botopt"><input type="radio" name="${name}" value="${value}" ${isChecked ? 'checked' : ''} ${isDisabled ? 'disabled' : ''}> ${label}</label>`;

function sourceOptions(preset) {
  const hasMoves = hasGame();
  const selected = [preset && Source.PRESET, hasMoves && Source.CURRENT, Source.START].find(Boolean);
  const moveNumber = hasMoves ? ` (lance ${moveNumberOfPly(state.ply || 1)})` : '';
  return [
    preset && { value: Source.PRESET, label: `Fim da linha <b>${escapeHtml(preset.name)}</b>` },
    { value: Source.CURRENT, label: `Posição que está no tabuleiro${moveNumber}`, isDisabled: !hasMoves },
    { value: Source.START, label: 'Posição inicial' },
    { value: Source.TEXT, label: 'Colar FEN ou PGN' },
  ].filter(Boolean).map(each => option({ ...each, name: 'botsrc', isChecked: each.value === selected })).join('');
}

const colorOptions = selected => [['turn', 'Lado que tem a vez'], ['w', 'Brancas'], ['b', 'Pretas']]
  .map(([value, label]) => option({ name: 'botcol', value, label, isChecked: value === selected })).join('');

const levelOptions = () => BOT_LEVELS
  .map(({ name }, index) => option({ name: 'botlvl', value: index, label: name, isChecked: index === preferences.level })).join('');

function dialogHtml(preset) {
  return `<div class="botdlg-in">
    <h4 id="botdlg-t">Jogar contra o bot</h4>
    <div class="botsec"><span class="botlbl">Começar a partir de</span>${sourceOptions(preset)}
      <textarea id="botfen" placeholder="Cole aqui um FEN ou um PGN" hidden></textarea>
      <p class="muted small" style="margin:4px 0 0">Para escolher outra posição, use Voltar e Avançar ou jogue os lances antes de abrir esta janela.</p>
    </div>
    <div class="botsec"><span class="botlbl">Você joga de</span>${colorOptions(preset ? preset.color : preferences.color)}</div>
    <div class="botsec"><span class="botlbl">Nível do bot</span><div class="botlvls">${levelOptions()}</div></div>
    <label class="botopt"><input type="checkbox" id="bothide" ${preferences.hide ? 'checked' : ''}> Esconder dicas, setas e avaliação durante a partida (recomendado)</label>
    <p id="boterr" class="small" style="color:var(--danger);margin:6px 0 0" aria-live="polite"></p>
    <div class="row" style="margin-top:10px"><button class="btn primary" id="botgo">Começar partida</button><button class="btn" id="botcancel">Cancelar</button></div>
  </div>`;
}

function bindDialog(dialog, preset) {
  const textBox = byId('botfen');
  const showError = message => { byId('boterr').textContent = message; };
  const close = () => { dialog.hidden = true; };
  dialog.querySelectorAll('input[name="botsrc"]').forEach(radio => {
    radio.onchange = () => {
      textBox.hidden = radio.value !== Source.TEXT || !radio.checked;
      showError('');
    };
  });
  textBox.oninput = () => showError('');
  byId('botcancel').onclick = close;
  dialog.onclick = event => { if (event.target === dialog) close(); };
  dialog.onkeydown = event => { if (event.key === 'Escape') close(); };
  byId('botgo').onclick = () => {
    const source = selectedValue(dialog, 'botsrc');
    try {
      const start = readStart(source, preset, textBox.value.trim());
      savePreferences(dialog);
      close();
      startBotGame({ ...start, ...preferences, name: source === Source.PRESET ? preset.name : null });
    } catch (error) {
      if (!(error instanceof InvalidStartError)) throw error;
      showError(error.message);
    }
  };
}

const selectedValue = (dialog, name) => dialog.querySelector(`input[name="${name}"]:checked`).value;

function savePreferences(dialog) {
  Object.assign(preferences, {
    level: Number(selectedValue(dialog, 'botlvl')),
    color: selectedValue(dialog, 'botcol'),
    hide: byId('bothide').checked,
  });
  writeObject(StorageKey.BOT, preferences);
  notifyDataSaved();
}

/** O ponto de partida escolhido não serve; a mensagem é mostrada ao usuário. */
class InvalidStartError extends Error {}

function readStart(source, preset, text) {
  if (source === Source.PRESET) return { line: [...preset.sans] };
  if (source === Source.CURRENT) return { line: state.line.slice(0, state.ply), startFen: state.startFen };
  if (source === Source.START) return { line: [] };
  if (!text) throw new InvalidStartError('Cole um FEN ou PGN primeiro.');
  try {
    return parseGameText(text);
  } catch (error) {
    throw new InvalidStartError('Não consegui ler esse FEN/PGN.');
  }
}
