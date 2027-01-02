import { BACK_ICON, byId, onClick } from '../../shared/dom.js';
import { PIECES_WITH_ARTICLE, colorName } from '../../shared/pieces.js';
import { evaluationText, richText } from './messages.js';
import {
  Stage, canAskHint, isSolving, leavePuzzle, mainLine, offeredPosition, repeatPuzzle, revealSolution, session,
  showLine, startNextPuzzle, takeHint,
} from './session.js';
import { COURSE_NAMES, DECISIONS, LEVELS, PHASES } from './themes.js';

export function renderPuzzle(panel) {
  const isSolved = session.stage === Stage.SOLVED;
  byId('pstatus').textContent = isSolved ? solvedStatus() : solvingStatus();
  panel.innerHTML = `<div class="panel tsess">${headerHtml(session.puzzle)}${isSolved ? solvedHtml() : solvingHtml()}</div>`;
  onClick(panel, '#pexit', leavePuzzle);
  onClick(panel, '#phint', takeHint);
  onClick(panel, '#psol', revealSolution);
  onClick(panel, '#pnext', startNextPuzzle);
  onClick(panel, '#pagain', repeatPuzzle);
  onClick(panel, '.pl-mv', ({ dataset }) => showLine(dataset.k, Number(dataset.pos)));
}

const headerHtml = ({ course, phase, lvl: level }) =>
  `<div class="thead"><button class="linkbtn" id="pexit">${BACK_ICON}${session.theme.name}</button><span class="tbadge n">${course ? COURSE_NAMES[course] : PHASES[phase]}</span><span class="tbadge n">${LEVELS[level]}</span></div>`;

// ---------- resolvendo ----------

function solvingStatus() {
  if (session.stage === Stage.INTRO) return 'O adversário vai jogar…';
  if (session.isPeeking) return 'Vendo a posição antes do lance do adversário';
  return `Sua vez · você joga de ${colorName(session.color)}`;
}

function solvingHtml() {
  const { kind, html } = session.message || instruction();
  return `<h3 class="tlname">Capturar, avançar ou ignorar?</h3>
    <div class="tmsg ${kind}" role="status">${html}</div>${hintHtml()}
    <div class="row" style="margin-top:12px"><button class="btn sm" id="phint" ${canAskHint() ? '' : 'disabled'}>${session.hints ? 'Mais uma dica' : 'Dica'}</button><button class="btn sm" id="psol" ${isSolving() ? '' : 'disabled'}>Ver solução</button></div>`;
}

function instruction() {
  const offer = session.stage === Stage.INTRO ? 'vai oferecer' : `jogou <b>${richText(session.puzzle.lastSan)}</b> e oferece`;
  return { kind: 'info', html: `O adversário ${offer} uma troca de peões. Jogue o melhor lance no tabuleiro.` };
}

/** A primeira dica mostra a peça; a segunda, a decisão. */
function hintHtml() {
  const { hints, puzzle } = session;
  if (!hints) return '';
  const square = mainLine(puzzle).uci.slice(0, 2);
  const { type } = offeredPosition(puzzle).game.get(square);
  const decision = hints > 1 ? ` A melhor decisão aqui é <b>${DECISIONS[puzzle.cat].infinitive}</b>.` : '';
  return `<div class="tmsg learn" style="margin-top:8px">Dica: jogue com <b>${PIECES_WITH_ARTICLE[type]} de ${square}</b>, a peça destacada no tabuleiro.${decision}</div>`;
}

// ---------- resolvido ----------

const solvedStatus = () => (session.shownLine ? 'Vendo a linha no tabuleiro' : 'Exercício resolvido');

function solvedHtml() {
  const { puzzle, message } = session;
  const lesson = puzzle.lesson ? `<p class="plesson"><b>${puzzle.motif}.</b> ${richText(puzzle.lesson)}</p>` : '';
  return `<h3 class="tlname">A decisão: ${DECISIONS[puzzle.cat].name.toLowerCase()}</h3>
    <div class="tmsg ${message.kind}" role="status">${message.html}${lesson}</div>
    <div class="row" style="margin:12px 0"><button class="btn primary" id="pnext">Próximo exercício</button><button class="btn" id="pagain">Repetir</button></div>
    <h4 class="sec">Comparando as opções</h4>
    ${optionsFromBest(puzzle).map(decision => optionHtml(puzzle, decision)).join('')}
    <p class="muted small">Clique num lance para ver no tabuleiro, ou use Voltar e Avançar. A avaliação é do seu ponto de vista: +1,0 equivale a um peão de vantagem.</p>`;
}

const optionsFromBest = ({ lines, cat: best }) =>
  Object.keys(lines).sort((a, b) => (b === best) - (a === best) || lines[b].cp - lines[a].cp);

function optionHtml(puzzle, decision) {
  const { cp: centipawns, why } = puzzle.lines[decision];
  return `<div class="popt ${decision === puzzle.cat ? 'best' : ''}"><div class="popt-h"><b>${DECISIONS[decision].name}</b><span class="ls ${centipawns < 0 ? 'neg' : 'pos'}" title="Avaliação do Stockfish do seu ponto de vista">${evaluationText(centipawns)}</span></div>
    <p>${richText(why)}</p><div class="pl">${lineMovesHtml(puzzle, decision)}</div></div>`;
}

function lineMovesHtml(puzzle, decision) {
  const { game } = offeredPosition(puzzle);
  return puzzle.lines[decision].pv.map((san, index) => {
    const isWhiteMove = game.turn() === 'w';
    const number = isWhiteMove ? `${game.moveNumber()}. ` : index === 0 ? `${game.moveNumber()}… ` : '';
    game.move(san);
    const position = index + 1;
    const isShown = session.shownLine?.decision === decision && session.shownLine.position === position;
    return `<button class="pl-mv ${isShown ? 'cur' : ''}" data-k="${decision}" data-pos="${position}">${number}${richText(san)}</button> `;
  }).join('');
}
