import { library } from '../library.js';
import { refresh, screen } from '../screen.js';
import { identifyPlayer } from './identify-player.js';
import { PgnError, parsePgn, splitPgn } from './pgn.js';

/** Texto digitado na caixa de PGN, mantido enquanto a tela é redesenhada. */
export const pgnForm = { text: '' };

export function importPgnText(text) {
  const pgns = splitPgn(text);
  if (!pgns.length) {
    screen.notes = ['Não encontrei nenhuma partida nesse texto. Cole o PGN completo, com os lances.'];
    refresh();
    return;
  }
  const { added, duplicates, rejections } = addGames(pgns);
  screen.notes = [...rejections, ...duplicateNotes(duplicates)];
  screen.isListExpanded = false;
  pgnForm.text = '';
  library.holdBackOlder(added);
  if (added.length && library.save()) identifyPlayer({ canGuess: true });
  else refresh();
}

function addGames(pgns) {
  const added = [];
  const rejections = [];
  let duplicates = 0;
  pgns.forEach((pgn, index) => {
    try {
      const game = library.add(parsePgn(pgn));
      if (game) added.push(game);
      else duplicates++;
    } catch (error) {
      if (!(error instanceof PgnError)) throw error;
      rejections.push(`A ${index + 1}ª partida ficou de fora: ${error.message}.`);
    }
  });
  return { added, duplicates, rejections };
}

function duplicateNotes(count) {
  if (!count) return [];
  return [count === 1 ? 'Uma partida já estava na lista.' : `${count} partidas já estavam na lista.`];
}
