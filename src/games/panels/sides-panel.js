import { byId, onClick } from '../../shared/dom.js';
import { lowerColorName, colorName } from '../../shared/pieces.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { dateText } from '../game-text.js';
import { identifyPlayer } from '../importing/identify-player.js';
import { library } from '../library.js';
import { notesHtml } from './import-form.js';

/** Pergunta de que lado o usuário jogou quando os nomes não bastam para saber. */
export function renderSides(panel) {
  const pending = library.gamesWithoutSide;
  const [game] = pending;
  const date = dateText(game);
  byId('gstatus').textContent = 'Falta saber de que lado você jogou';
  panel.innerHTML = `<div class="panel"><h3>Qual destes é você?</h3><p class="small">${date ? `Partida de ${date}, com` : 'Partida com'} ${pluralize(Math.ceil(game.sans.length / 2), 'lance')}. ${consequenceText(pending.length - 1)}</p>
      <div class="gwho">${sideButton('w', game.white)}${sideButton('b', game.black)}</div><button class="linkbtn" id="gskip">Não joguei esta partida: tirar da lista</button>${notesHtml()}</div>`;
  onClick(panel, '[data-c]', ({ dataset }) => chooseSide(game, dataset.c));
  onClick(panel, '#gskip', () => {
    library.remove(game);
    identifyPlayer();
  });
}

function consequenceText(otherGames) {
  if (!otherGames) return 'O site vai lembrar do nome nas próximas.';
  return `A resposta vale para as outras ${otherGames === 1 ? 'partidas' : `${otherGames} partidas`} em que o nome aparecer.`;
}

const sideButton = (color, name) =>
  `<button class="btn" data-c="${color}">${name ? `${escapeHtml(name)} <span class="muted small">(${lowerColorName(color)})</span>` : colorName(color)}</button>`;

function chooseSide(game, color) {
  const name = color === 'w' ? game.white : game.black;
  game.color = color;
  if (name && game.white !== game.black) library.addPlayer(name);
  identifyPlayer();
}
