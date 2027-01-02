import { byId } from '../../shared/dom.js';
import { escapeHtml } from '../../shared/text.js';
import { ANALYSIS_BATCH } from '../game-library.js';
import { ALL_PACES, MAX_GAMES, PACES, importForm, importFromChessCom, stopImport } from '../importing/chess-com-import.js';
import { importPgnText, pgnForm } from '../importing/pgn-import.js';
import { library } from '../library.js';
import { screen, scrollToList } from '../screen.js';

const DEFAULT_PACE = 'rapid';

export const notesHtml = () => (screen.notes.length
  ? `<div class="tmsg info" role="status" style="min-height:0;margin:12px 0 0">${screen.notes.map(escapeHtml).join('<br>')}</div>` : '');

export const importFormHtml = () => `${importForm.job ? searchingHtml(importForm.job) : chessComFormHtml()}<p class="gor"><span>ou</span></p>${pgnFormHtml()}`;

const searchingHtml = ({ text }) => `<div class="tmsg info" role="status" style="min-height:0;margin-top:12px"><span id="ggett">${escapeHtml(text)}</span></div><div class="row"><button class="btn sm" id="ggetstop">Cancelar busca</button></div>`;

function chessComFormHtml() {
  const { lastImport } = library;
  const user = importForm.user || lastImport?.user || '';
  const pace = importForm.pace || lastImport?.pace || DEFAULT_PACE;
  return `<form id="gcc"><label class="gfield" for="guser">Seu usuário do Chess.com</label>
      <div class="gcc"><input id="guser" class="ginput" type="text" value="${escapeHtml(user)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="nome de usuário"><select id="gpace" class="ginput" aria-label="Ritmo">${paceOptions(pace)}</select><button class="btn primary" type="submit">${lastImport ? 'Buscar novas' : 'Buscar partidas'}</button></div>
      <p class="muted small" style="margin:8px 0 0">Sem senha: o site lê só as partidas públicas, até ${MAX_GAMES}, e analisa as ${ANALYSIS_BATCH} mais recentes.</p></form>
      ${manualDownloadHtml()}`;
}

const paceOptions = selected => Object.entries({ ...PACES, [ALL_PACES]: 'Todos os ritmos' })
  .map(([pace, name]) => `<option value="${pace}" ${pace === selected ? 'selected' : ''}>${name}</option>`).join('');

function manualDownloadHtml() {
  const { help } = importForm;
  return help ? `<div class="gcase"><a href="${escapeHtml(help.url)}" target="_blank" rel="noopener">Baixar as partidas de ${help.monthName}</a> e depois usar “Escolher arquivo .pgn”.</div>` : '';
}

const pgnFormHtml = () => `<label class="gfield" for="gtxt">Cole aqui um ou mais PGNs</label><div class="gfield" style="margin:0"><textarea id="gtxt" placeholder="[Event &quot;Live Chess&quot;] … 1. e4 e5 2. Nf3 …">${escapeHtml(pgnForm.text)}</textarea></div>
      <div class="row"><button class="btn" id="gadd">Analisar</button><button class="btn" id="gpick">Escolher arquivo .pgn</button><input type="file" id="gfile" accept=".pgn,.txt,text/plain,application/x-chess-pgn" multiple hidden></div>
      <p class="muted small" style="margin-bottom:0">No Chess.com, abra a partida, toque em Compartilhar e copie o PGN. Você pode juntar várias partidas no mesmo texto.</p>`;

export function bindImportForm() {
  if (importForm.job) byId('ggetstop').onclick = stopImport;
  else bindChessComForm();
  bindPgnForm();
}

function bindChessComForm() {
  const userInput = byId('guser');
  const paceSelect = byId('gpace');
  userInput.oninput = () => { importForm.user = userInput.value; };
  paceSelect.onchange = () => { importForm.pace = paceSelect.value; };
  byId('gcc').onsubmit = event => {
    event.preventDefault();
    importFromChessCom(userInput.value, paceSelect.value);
    scrollToList();
  };
}

function bindPgnForm() {
  const textArea = byId('gtxt');
  const fileInput = byId('gfile');
  textArea.oninput = () => { pgnForm.text = textArea.value; };
  byId('gadd').onclick = () => importPgnText(textArea.value);
  byId('gpick').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const texts = await Promise.all([...fileInput.files].map(file => file.text()));
    if (texts.length) importPgnText(texts.join('\n\n'));
  };
}

export const showImportProgress = text => {
  const label = byId('ggett');
  if (label) label.textContent = text;
};

export function focusPgnBox() {
  const textArea = byId('gtxt');
  textArea.scrollIntoView({ block: 'center' });
  textArea.focus({ preventScroll: true });
}
