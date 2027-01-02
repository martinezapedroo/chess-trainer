import { byId } from '../../shared/dom.js';
import { colorName } from '../../shared/pieces.js';
import { ServiceName, findService } from '../../shared/services.js';
import { escapeHtml } from '../../shared/text.js';
import { showToast } from '../../shared/toast.js';
import { cancelAllSearches, helperEngine, SearchTag } from '../engine/engines.js';
import { analysis, startAnalysis } from '../engine/live-analysis.js';
import { letOpponentPlay, rebuildPosition } from '../game-session.js';
import { cancelOpponentMove } from '../opponent.js';
import { offerPreviousGame, snapshotGame } from '../saved-game.js';
import { BOT_LEVELS, canCreateReport, hasGame, isMyTurn, state } from '../state.js';
import { refresh, view } from '../view.js';

/** color: 'w', 'b' ou 'turn' (quem tem a vez na posição). */
export function startBotGame({ line, startFen = null, color, level, hide, name }) {
  const previousGame = losesMoves(line, startFen) ? snapshotGame() : null;
  const hintsHiddenBeforeBot = state.bot ? state.hintsHiddenBeforeBot : state.areHintsHidden;
  cancelOpponentMove();
  cancelAllSearches();
  analysis.current = null;
  Object.assign(state, { startFen, line, ply: line.length, annotations: {} });
  rebuildPosition();
  const myColor = color === 'turn' ? state.game.turn() : color;
  Object.assign(state, {
    myColor,
    isFlipped: myColor === 'b',
    level,
    isOpponentAutomatic: true,
    hintsHiddenBeforeBot,
    areHintsHidden: hide,
    isHintRevealed: false,
    bot: { level, name, over: state.game.isGameOver() },
  });
  view.controls();
  view.botBar();
  refresh();
  startAnalysis();
  letOpponentPlay();
  const message = isMyTurn() ? 'Partida começou: sua vez!' : 'Partida começou: o bot joga primeiro.';
  if (previousGame) offerPreviousGame(message, previousGame);
  else showToast(message);
}

/** A partida anterior só precisa ser oferecida de volta se algum lance dela ficar de fora. */
function losesMoves(line, startFen) {
  const isContinuation = state.startFen === startFen && state.line.every((san, index) => line[index] === san);
  return hasGame() && !isContinuation;
}

/** Sai do modo bot e devolve as opções como estavam antes da partida. */
export function leaveBotGame() {
  cancelOpponentMove();
  helperEngine.cancel(SearchTag.OPPONENT);
  state.bot = null;
  state.isOpponentAutomatic = false;
  if (state.hintsHiddenBeforeBot != null) state.areHintsHidden = state.hintsHiddenBeforeBot;
  state.hintsHiddenBeforeBot = null;
  view.controls();
  view.botBar();
}

export function stopAndAnalyze() {
  leaveBotGame();
  refresh();
  showToast('Partida contra o bot encerrada. Agora você pode analisar a posição com as dicas.');
}

export const openReport = () => findService(ServiceName.GAMES)?.reportBoardGame();

export function renderBotBar() {
  const bar = byId('botbar');
  const { bot } = state;
  bar.hidden = !bot;
  if (!bot) {
    bar.innerHTML = '';
    return;
  }
  const name = bot.name ? ` · ${escapeHtml(bot.name)}` : '';
  const report = bot.over && canCreateReport()
    ? '<button class="btn sm primary" id="botreport" style="margin-left:auto">Ver o que treinar</button>' : '';
  bar.innerHTML = `<span>Contra o bot · <b>${BOT_LEVELS[bot.level].name}</b> · você de ${colorName(state.myColor)}${name}</span>${report}<button class="btn sm" id="botstop">${bot.over ? 'Fechar' : 'Encerrar e analisar'}</button>`;
  byId('botstop').onclick = stopAndAnalyze;
  if (report) byId('botreport').onclick = openReport;
}

export function announceBotResult() {
  const didIWin = state.game.isCheckmate() && !isMyTurn();
  const canReport = canCreateReport() && findService(ServiceName.GAMES);
  const message = resultMessage(state.game, didIWin);
  showToast(canReport ? message : `${message} Use "Analisar a partida inteira" na aba Partida para revisar.`, {
    kind: didIWin ? 'best' : undefined,
    action: canReport ? { label: 'Ver o que treinar', fn: openReport } : undefined,
  });
}

function resultMessage(game, didIWin) {
  if (game.isCheckmate()) return didIWin ? 'Xeque-mate! Você venceu o bot! 🎉' : 'Xeque-mate: o bot venceu.';
  if (game.isStalemate()) return 'Afogamento: empate.';
  if (game.isThreefoldRepetition()) return 'Empate por repetição.';
  if (game.isInsufficientMaterial()) return 'Empate: material insuficiente.';
  return 'Empate.';
}
