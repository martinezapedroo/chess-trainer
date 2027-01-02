import { byId } from '../shared/dom.js';
import { StorageKey, notifyDataSaved, onDataLoaded, readFlag, writeFlag } from '../shared/storage.js';
import { Mode, isModeActive } from '../shell/navigation.js';
import { openBotDialog } from './bot/bot-dialog.js';
import { renderBotBar, stopAndAnalyze } from './bot/bot-game.js';
import { goToPly, letOpponentPlay } from './game-session.js';
import { gradeCurrentMoveSoon } from './grading.js';
import { startNewGame } from './new-game.js';
import { renderPlayArrows, renderPlayBoard } from './play-board.js';
import { replaceGame, saveGame } from './saved-game.js';
import { colorOfPly, state } from './state.js';
import { refresh, view } from './view.js';

/** Deixa os botões e opções de acordo com a partida. */
export function syncControls() {
  byId('auto').checked = state.isOpponentAutomatic;
  byId('level').value = String(state.level);
  byId('hide').checked = state.areHintsHidden;
  byId('arrows-on').checked = state.areArrowsVisible;
  document.querySelectorAll('.side-btn').forEach(button => button.classList.toggle('on', button.dataset.c === state.myColor));
}

export function enableControls() {
  bindGameButtons();
  bindOptions();
  bindKeyboard();
  onDataLoaded(reloadPreferences);
}

/** Com oponente automático, volta até ser a sua vez de novo. */
export function stepBack() {
  const previous = state.ply - 1;
  const isMyMove = colorOfPly(previous + 1) === state.myColor;
  goToPly(state.isOpponentAutomatic && previous > 0 && !isMyMove ? previous - 1 : previous);
}

function bindGameButtons() {
  const startOver = color => replaceGame('Nova partida.', () => startNewGame(color));
  document.querySelectorAll('.side-btn').forEach(button => { button.onclick = () => startOver(button.dataset.c); });
  document.querySelectorAll('.tab').forEach(tab => {
    tab.onclick = () => {
      state.tab = tab.dataset.tab;
      view.panels();
    };
  });
  byId('newgame').onclick = () => startOver(state.myColor);
  byId('back').onclick = stepBack;
  byId('fwd').onclick = () => goToPly(state.ply + 1);
  byId('botbtn').onclick = () => openBotDialog();
  byId('flip').onclick = () => {
    state.isFlipped = !state.isFlipped;
    renderPlayBoard();
    saveGame();
  };
}

function bindOptions() {
  byId('level').onchange = ({ target }) => {
    state.level = Number(target.value);
    if (state.bot) state.bot.level = state.level;
    renderBotBar();
    saveGame();
  };
  byId('auto').onchange = ({ target }) => {
    state.isOpponentAutomatic = target.checked;
    letOpponentPlay();
    view.panels();
    if (state.bot && !target.checked) stopAndAnalyze();
  };
  byId('hide').onchange = ({ target }) => {
    state.areHintsHidden = target.checked;
    refresh();
  };
  byId('arrows-on').onchange = ({ target }) => {
    state.areArrowsVisible = target.checked;
    writeFlag(StorageKey.SHOW_ARROWS, target.checked);
    notifyDataSaved();
    renderPlayArrows();
  };
  byId('grade-on').addEventListener('change', gradeCurrentMoveSoon);
}

const SHORTCUTS = { ArrowLeft: 'back', ArrowRight: 'fwd', f: 'flip', a: 'arrows-on' };

function bindKeyboard() {
  document.addEventListener('keydown', ({ key, target }) => {
    const isTyping = /^(TEXTAREA|INPUT|SELECT)$/.test(target.tagName) && target.type !== 'checkbox';
    if (!isTyping && isModeActive(Mode.PLAY) && SHORTCUTS[key]) byId(SHORTCUTS[key]).click();
  });
}

/** A conta ou outra aba pode ter trazido outras preferências. */
function reloadPreferences() {
  const loaded = {
    isSuggestionListHidden: readFlag(StorageKey.HIDE_SUGGESTIONS, false),
    isPlanVisible: readFlag(StorageKey.SHOW_PLAN, true),
    areArrowsVisible: readFlag(StorageKey.SHOW_ARROWS, true),
  };
  const hasChanged = Object.entries(loaded).some(([name, value]) => state[name] !== value);
  if (!hasChanged) return;
  Object.assign(state, loaded);
  syncControls();
  refresh();
}
