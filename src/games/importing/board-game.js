import { ServiceName, findService } from '../../shared/services.js';
import { gameFromSans } from '../../shared/position.js';
import { Mode, setMode } from '../../shell/navigation.js';
import { startAnalysis } from '../analysis-run.js';
import { Ending } from '../categories.js';
import { library } from '../library.js';
import { openHome, openReport } from '../navigation.js';
import { localDateAndTime } from './chess-com-import.js';

/** Leva a partida da aba Jogar para a análise e abre o relatório dela. */
export function reportBoardGame() {
  const { sans, color, opponentName } = findService(ServiceName.PLAY).currentGame();
  setMode(Mode.GAMES);
  const moves = sans.join(' ');
  const existing = library.games.find(game => game.color === color && game.sans.join(' ') === moves);
  if (existing?.r) {
    openReport(existing);
    return;
  }
  if (!existing && library.add(describeBoardGame(sans, color, opponentName), { color })) library.save();
  openHome();
  startAnalysis();
}

function describeBoardGame(sans, color, opponent) {
  const user = library.players[0] || 'Você';
  return {
    white: color === 'w' ? user : opponent,
    black: color === 'w' ? opponent : user,
    we: 0, be: 0, time: '', tc: '', sans,
    date: localDateAndTime(new Date()).date,
    ...outcomeOf(gameFromSans(sans)),
  };
}

function outcomeOf(game) {
  if (game.isCheckmate()) return { result: game.turn() === 'w' ? '0-1' : '1-0', end: Ending.MATE };
  return game.isGameOver() ? { result: '1/2-1/2', end: Ending.DRAW } : { result: '*', end: Ending.UNKNOWN };
}
