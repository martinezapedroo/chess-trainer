import { BACK_ICON, byId, onClick, progressBar } from '../../shared/dom.js';
import { figurineMove, figurineText } from '../../shared/notation.js';
import { escapeHtml } from '../../shared/text.js';
import {
  Phase, View, canAskHint, canPlay, leaveLine, learnLine, repeatInPhase, restartLine, session, takeHint,
} from './session.js';

/** Partes que aparecem tanto durante a linha quanto depois dela. */

export const lineNameHtml = () => figurineText(escapeHtml(session.line.name));

export function lineHeaderHtml() {
  const { course, phase, queue } = session;
  const phaseTag = phase === Phase.LEARN
    ? '<span class="tphase learn">1 · Aprender</span>' : '<span class="tphase prac">2 · Praticar</span>';
  const queueTag = queue ? `<span class="muted small"> · Revisão ${queue.position + 1}/${queue.lineIndexes.length}</span>` : '';
  return `<div class="thead"><button class="linkbtn" id="texit">${BACK_ICON}${escapeHtml(course.name)}</button>${phaseTag}${queueTag}</div>
    <h3 class="tlname">${lineNameHtml()}</h3>`;
}

export function lineMovesHtml() {
  const rows = [];
  for (let index = 0; index < session.moves.length; index += 2) {
    rows.push(`<span class="mn">${index / 2 + 1}.</span>${moveHtml(index)}${moveHtml(index + 1)}`);
  }
  return `<div class="tmoves">${rows.join('')}</div>`;
}

function moveHtml(index) {
  const { moves, ply, phase, view } = session;
  if (index >= moves.length) return '<span></span>';
  if (index < ply) return `<button class="tm done" data-ply="${index + 1}">${figurineMove(moves[index])}</button>`;
  const canBeSeen = phase === Phase.LEARN || view === View.DONE;
  return `<span class="tm hidden">${canBeSeen ? figurineMove(moves[index]) : '•••'}</span>`;
}

// ---------- linha em andamento ----------

export function renderLine(panel) {
  const { course, message, phase } = session;
  byId('tstatus').innerHTML = `${canPlay() ? 'Sua vez' : 'Oponente jogando…'} · ${escapeHtml(course.name)}`;
  const isLearning = phase === Phase.LEARN;
  panel.innerHTML = `<div class="panel tsess">${lineHeaderHtml()}
    ${ownMovesProgressHtml()}
    <div class="tmsg ${message.kind}">${message.html}</div>
    ${isLearning ? '' : hintHtml()}
    ${lineMovesHtml()}
    <div class="row"><button class="btn sm" id="trestart">Reiniciar linha</button>${isLearning
    ? '<button class="btn sm" id="tskip">Ir direto para a prática</button>'
    : '<button class="btn sm" id="trelearn">Ver com ajuda</button>'}</div></div>`;
  onClick(panel, '#texit', leaveLine);
  onClick(panel, '#trestart', restartLine);
  onClick(panel, '#tskip', () => repeatInPhase(Phase.PRACTICE));
  onClick(panel, '#trelearn', () => learnLine(session.lineIndex));
  onClick(panel, '#thint', takeHint);
}

function ownMovesProgressHtml() {
  const { course, moves, ply } = session;
  const isOwn = index => (index % 2 === 0) === (course.color === 'w');
  const ownIndexes = moves.map((_, index) => index).filter(isOwn);
  const played = ownIndexes.filter(index => index < ply).length;
  return `<div class="tprog">${progressBar(played, ownIndexes.length)}<span class="small muted">${played}/${ownIndexes.length} lances</span></div>`;
}

const hintHtml = () =>
  `<div class="row"><button class="btn sm" id="thint" ${canAskHint() ? '' : 'disabled'}>Dica</button><span class="small muted">Erros: <b>${session.mistakes}</b></span></div>`;
