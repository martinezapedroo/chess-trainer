import { StorageKey, readObject, writeObject } from '../shared/storage.js';
import { gameFromSans } from '../shared/position.js';
import { showToast } from '../shared/toast.js';
import { cancelAllSearches } from './engine/engines.js';
import { analysis, startAnalysis } from './engine/live-analysis.js';
import { letOpponentPlay, rebuildPosition } from './game-session.js';
import { cancelOpponentMove } from './opponent.js';
import { BOT_LEVELS, hasGame, state } from './state.js';
import { refresh, view } from './view.js';

/** Cópia da partida do tabuleiro. Os nomes dos campos são o formato gravado neste navegador. */
export const snapshotGame = () => ({
  line: [...state.line],
  ply: state.ply,
  startFen: state.startFen,
  me: state.myColor,
  flipped: state.isFlipped,
  annot: { ...state.annotations },
  autoOpp: state.isOpponentAutomatic,
  level: state.level,
  hide: state.areHintsHidden,
  bot: state.bot && { ...state.bot },
  prevHide: state.hintsHiddenBeforeBot,
});

export const saveGame = () => writeObject(StorageKey.CURRENT_GAME, snapshotGame());

/** Abre a partida que estava no tabuleiro na última visita. Devolve false se não houver uma válida. */
export function restoreSavedGame() {
  const snapshot = readObject(StorageKey.CURRENT_GAME);
  if (!snapshot || !isValidSnapshot(snapshot)) return false;
  applySnapshot(snapshot);
  return true;
}

/** Aviso com o botão que traz de volta a partida anterior. */
export function offerPreviousGame(message, previousGame) {
  showToast(message, {
    action: {
      label: '↶ Recuperar a anterior',
      fn: () => {
        applySnapshot(previousGame);
        letOpponentPlay();
      },
    },
  });
}

/** Troca a partida do tabuleiro e oferece a anterior de volta. */
export function replaceGame(message, startAnother, { alwaysNotify = false } = {}) {
  const previousGame = hasGame() ? snapshotGame() : null;
  startAnother();
  if (previousGame) offerPreviousGame(message, previousGame);
  else if (alwaysNotify) showToast(message);
}

function isValidSnapshot({ line, ply, startFen, me, level, bot }) {
  try {
    gameFromSans(line, startFen);
  } catch (error) {
    return false;
  }
  const hasValidLevel = BOT_LEVELS[level] && (!bot || BOT_LEVELS[bot.level]);
  return ply >= 0 && ply <= line.length && /^[wb]$/.test(me) && Boolean(hasValidLevel);
}

function applySnapshot(snapshot) {
  cancelOpponentMove();
  cancelAllSearches();
  analysis.current = null;
  Object.assign(state, {
    line: [...snapshot.line],
    ply: snapshot.ply,
    startFen: snapshot.startFen || null,
    myColor: snapshot.me,
    isFlipped: Boolean(snapshot.flipped),
    annotations: { ...snapshot.annot },
    isOpponentAutomatic: Boolean(snapshot.autoOpp),
    level: snapshot.level,
    areHintsHidden: Boolean(snapshot.hide),
    isHintRevealed: false,
    bot: snapshot.bot ? { ...snapshot.bot } : null,
    hintsHiddenBeforeBot: snapshot.prevHide ?? null,
  });
  rebuildPosition();
  view.controls();
  view.botBar();
  refresh();
  startAnalysis();
}
