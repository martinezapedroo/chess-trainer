import { byId } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { colorName, opponentOf } from '../../shared/pieces.js';
import { escapeHtml } from '../../shared/text.js';
import { namesBySide, translateOpening } from '../openings/opening-names.js';
import { colorOfPly, isMyTurn, moveNumberOfPly, state } from '../state.js';

export function renderStatus() {
  const { game } = state;
  byId('status').innerHTML = statusText(game);
  byId('turn-dot').className = `turn-dot ${game.turn() === 'w' ? 'tw' : 'tb'}`;
}

export const showOpponentThinking = () => {
  byId('status').innerHTML += ' · <span class="muted">oponente pensando…</span>';
};

function statusText(game) {
  if (game.isCheckmate()) return `Xeque-mate! ${colorName(opponentOf(game.turn()))} venceram.`;
  if (game.isStalemate()) return 'Afogamento: empate.';
  if (game.isDraw()) return 'Empate.';
  const check = game.inCheck() ? ' · <b>Xeque!</b>' : '';
  return `${isMyTurn() ? 'Sua vez' : 'Vez do oponente'} · ${colorName(game.turn())} jogam${check}`;
}

export function renderOpeningPanel({ opening, leftTheoryAt }) {
  byId('opening').innerHTML = opening ? openingHtml(opening, leftTheoryAt) : `<div class="op-empty">${missingOpeningText()}</div>`;
}

function missingOpeningText() {
  if (state.startFen) return 'Partida a partir de uma posição montada, sem abertura para identificar.';
  if (!state.ply) return 'Faça o primeiro lance. A abertura e a defesa aparecem aqui.';
  return 'Abertura pouco comum, sem nome na base.';
}

function openingHtml([eco, name], leftTheoryAt) {
  const sides = namesBySide(name, state.line[0]);
  const { family, variation } = translateOpening(name);
  return `
    <div class="op-row"><span class="op-lbl">Abertura <small>(brancas)</small></span><span class="op-val">${escapeHtml(sides.white)}</span></div>
    <div class="op-row"><span class="op-lbl">Defesa <small>(pretas)</small></span><span class="op-val">${escapeHtml(sides.black)}</span></div>
    <div class="op-full"><span class="eco">${eco}</span> ${escapeHtml(family)}${variation ? ` · ${escapeHtml(variation)}` : ''}
      <div class="op-en" title="Nome em inglês (útil para buscar no Chess.com)">${escapeHtml(name)}</div></div>
    ${theoryHtml(leftTheoryAt)}`;
}

function theoryHtml(leftTheoryAt) {
  if (leftTheoryAt === null) return '<div class="book in">● Na teoria</div>';
  const moveNumber = `${moveNumberOfPly(leftTheoryAt)}${colorOfPly(leftTheoryAt) === 'w' ? '' : '…'}`;
  return `<div class="book out">○ Fora da teoria desde o lance ${moveNumber} (${figurineMove(state.line[leftTheoryAt - 1])})</div>`;
}
