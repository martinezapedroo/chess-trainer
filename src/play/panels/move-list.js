import { byId, onClick } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { goToPly } from '../game-session.js';
import { GRADES } from '../move-grading.js';
import { annotationOf, isSecretGame, moveNumberOfPly, plyOffset, state } from '../state.js';

const UNREMARKABLE_GRADES = ['exc', 'good'];

export function renderMoveList() {
  const box = byId('moves');
  box.innerHTML = state.line.length ? rowsHtml() : '<span class="muted small">Nenhum lance ainda.</span>';
  onClick(box, '.ms', ({ dataset }) => goToPly(Number(dataset.ply)));
  scrollToCurrentMove(box);
}

function rowsHtml() {
  const firstPly = 1 - plyOffset(); // quando as pretas começam, a primeira linha só tem o lance delas
  const rows = [];
  for (let ply = firstPly; ply <= state.line.length; ply += 2) {
    const whiteMove = ply < 1 ? '<span class="muted">…</span>' : moveHtml(ply);
    const blackMove = ply < state.line.length ? moveHtml(ply + 1) : '<span></span>';
    rows.push(`<span class="mn">${moveNumberOfPly(ply)}.</span>${whiteMove}${blackMove}`);
  }
  return rows.join('');
}

function moveHtml(ply) {
  const classes = ['ms', ply === state.ply && 'cur', ply > state.ply && 'future'].filter(Boolean).join(' ');
  return `<span class="${classes}" data-ply="${ply}">${figurineMove(state.line[ply - 1])}${gradeMark(ply)}</span>`;
}

function gradeMark(ply) {
  const gradeId = isSecretGame() ? null : annotationOf(ply)?.k;
  if (!gradeId || UNREMARKABLE_GRADES.includes(gradeId)) return '';
  const { css, name, symbol } = GRADES[gradeId];
  return `<i class="an ${css}" title="${name}">${symbol}</i>`;
}

/** Rola só a caixa de lances, nunca a página, e só quando o lance atual muda. */
function scrollToCurrentMove(box) {
  const current = box.querySelector('.ms.cur');
  if (!current || box.dataset.lastPly === String(state.ply)) return;
  box.dataset.lastPly = String(state.ply);
  const { offsetTop: top, offsetHeight: height } = current;
  const isVisible = top >= box.scrollTop && top + height <= box.scrollTop + box.clientHeight;
  if (!isVisible) box.scrollTop = Math.max(0, top - box.clientHeight / 2);
}
