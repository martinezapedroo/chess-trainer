import { startAnalysis } from '../analysis-run.js';
import { library } from '../library.js';
import { View, refresh, screen, scrollToList } from '../screen.js';
import { commonPlayer } from './pgn.js';

/** Descobre de que lado o usuário jogou; só pergunta quando não dá para saber. */
export function identifyPlayer({ canGuess = false } = {}) {
  library.assignKnownSides();
  if (canGuess && library.gamesWithoutSide.length && !library.players.length) guessPlayer();
  library.save();
  screen.view = library.gamesWithoutSide.length ? View.SIDES : View.HOME;
  refresh();
  if (screen.view === View.HOME) scrollToList();
  startAnalysis();
}

function guessPlayer() {
  const name = commonPlayer(library.gamesWithoutSide);
  if (!name) return;
  library.addPlayer(name);
  screen.notes.unshift(`Reconheci você como ${name}, o nome que aparece em todas as partidas.`);
  library.assignKnownSides();
}
