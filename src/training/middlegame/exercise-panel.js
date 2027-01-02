import { BACK_ICON, byId, onClick, progressBar } from '../../shared/dom.js';
import { figurineText } from '../../shared/notation.js';
import { PIECES_WITH_ARTICLE, colorName } from '../../shared/pieces.js';
import { ServiceName, findService } from '../../shared/services.js';
import { pluralize } from '../../shared/text.js';
import { Mode, setMode } from '../../shell/navigation.js';
import { TOPICS, courseOf, lineNameOf, openingMovesOf } from './exercises.js';
import {
  Stage, canAskHint, choosePlan, isAtCurrentPosition, isPerfect, isReviewing, leaveExercise, planMove,
  repeatExercise, session, showPosition, startNext, takeHint, wrongMoves,
} from './session.js';

export const isPlanning = () => session.stage === Stage.INTRO || session.stage === Stage.PLANNING;

export function renderExercise(panel) {
  const isDone = session.stage === Stage.DONE;
  byId('mstatus').textContent = isDone ? doneStatus() : playingStatus();
  panel.innerHTML = `<div class="panel tsess">${headerHtml()}${isDone ? doneHtml() : playingHtml()}</div>`;
  onClick(panel, '#mexit', leaveExercise);
  onClick(panel, '[data-plan]', ({ dataset }) => choosePlan(Number(dataset.plan)));
  onClick(panel, '#mhint', takeHint);
  onClick(panel, '#mnext', startNext);
  onClick(panel, '#magain', repeatExercise);
  onClick(panel, '#mbot', continueAgainstBot);
  onClick(panel, '[data-at]', ({ dataset }) => showPosition(Number(dataset.at)));
}

function headerHtml() {
  const { filter, exercise } = session;
  const courseBadge = filter?.isCourse ? '' : `<span class="tbadge n">${courseOf(exercise).name}</span>`;
  return `<div class="thead"><button class="linkbtn" id="mexit">${BACK_ICON}${filter ? filter.name : 'Meio-jogo'}</button>${courseBadge}</div>`;
}

// ---------- exercício em andamento ----------

function playingStatus() {
  const { stage, color, turnIndex, wrongSquare, exercise } = session;
  if (stage === Stage.INTRO) return 'O adversário vai jogar…';
  if (isReviewing()) return 'Vendo uma posição anterior';
  if (stage === Stage.PLANNING) return `Qual é o plano? · você joga de ${colorName(color)}`;
  if (stage === Stage.WAITING) return wrongSquare ? 'Esse não é o lance' : 'O adversário está pensando…';
  return `Sua vez · lance ${turnIndex + 1} de ${exercise.seq.length}`;
}

function playingHtml() {
  const { exercise } = session;
  const title = isPlanning() ? 'Qual é o plano aqui?' : figurineText(exercise.plans.find(plan => plan.ok).t);
  const { kind, html } = session.message || instruction();
  return `<h3 class="tlname">${title}</h3>
    <div class="tmsg ${kind}" role="status">${html}</div>${hintHtml()}
    ${session.stage === Stage.PLANNING ? planButtonsHtml() : ''}
    ${isPlanning() ? '' : hintButtonHtml() + movesProgressHtml()}
    <p class="muted small" style="margin-bottom:0">Posição da linha ${figurineText(lineNameOf(exercise))}.</p>`;
}

const instruction = () => ({
  kind: 'info',
  html: session.stage === Stage.INTRO
    ? 'A abertura acabou. Observe o lance do adversário.'
    : `Depois de <b>${figurineText(session.exercise.seq[0].o)}</b>, qual é o seu plano?`,
});

function hintHtml() {
  if (!session.hintLevel || session.stage !== Stage.PLAYING) return '';
  const { san, piece, from } = planMove();
  const hint = session.hintLevel > 1
    ? `O lance é <b>${figurineText(san)}</b>.`
    : `Dica: jogue com <b>${PIECES_WITH_ARTICLE[piece]} de ${from}</b>.`;
  return `<div class="tmsg learn" style="margin-top:8px">${hint}</div>`;
}

const planButtonsHtml = () => `<div class="row mplans">${session.plans.map((plan, index) =>
  `<button class="mplan" data-plan="${index}" ${session.rejectedPlans.includes(index) ? 'disabled' : ''}>${figurineText(plan.t)}</button>`).join('')}</div>`;

const hintButtonHtml = () =>
  `<div class="row" style="margin-top:12px"><button class="btn sm" id="mhint" ${canAskHint() ? '' : 'disabled'}>${session.hintLevel ? 'Mostrar o lance' : 'Dica'}</button></div>`;

function movesProgressHtml() {
  const total = session.exercise.seq.length;
  const played = Math.floor(session.sans.length / 2);
  return `<div class="tprog" style="margin:14px 0 0">${progressBar(played, total)}<span class="muted small">${played} de ${total} lances</span></div>`;
}

// ---------- exercício concluído ----------

const doneStatus = () => (isAtCurrentPosition() ? 'Exercício concluído' : 'Vendo o exercício no tabuleiro');

function doneHtml() {
  const { exercise, message } = session;
  return `<h3 class="tlname">${exercise.t}</h3>
    <div class="tdone" role="status"><h4>${isPerfect() ? 'Plano executado' : 'Exercício concluído'}</h4><p class="small">${message.html}</p></div>
    <div class="row"><button class="btn primary" id="mnext">Próximo exercício</button><button class="btn" id="magain">Repetir</button><button class="btn" id="mbot">Continuar contra o bot</button></div>
    <p class="small">${resultText()}</p>
    <h4 class="sec">O que ficou</h4><p>${figurineText(exercise.end)}</p>
    <h4 class="sec">O plano, lance a lance</h4>
    <ol class="mg-moves">${exercise.seq.map(turnItem).join('')}</ol>
    <p class="muted small">Clique num lance para ver no tabuleiro, ou use Voltar e Avançar. Tema: ${TOPICS[exercise.th].name.toLowerCase()}. Posição da linha ${figurineText(lineNameOf(exercise))}.</p>`;
}

function resultText() {
  if (isPerfect()) return 'Plano e lances certos, sem ajuda.';
  const { rejectedPlans, hintsTaken } = session;
  const plan = rejectedPlans.length ? `O plano saiu na ${rejectedPlans.length + 1}ª tentativa.` : 'Plano certo de primeira.';
  const moves = wrongMoves() ? pluralize(wrongMoves(), 'lance errado', 'lances errados') : 'Nenhum lance errado';
  const hints = hintsTaken ? `, ${pluralize(hintsTaken, 'dica')}` : '';
  return `${plan} ${moves}${hints}. Este exercício volta mais tarde.`;
}

function turnItem({ o: opponentSan, m: planSan, w: reason, err: opponentMistake }, index) {
  const mistakes = session.mistakesByTurn[index];
  const opponentMove = moveButton(2 * index + 1, `${figurineText(opponentSan)}${opponentMistake ? '?' : ''}`);
  const ownMove = moveButton(2 * index + 2, figurineText(planSan));
  const mistakeBadge = mistakes ? `<span class="tbadge n">${pluralize(mistakes, 'erro')}</span>` : '';
  const warning = opponentMistake ? `<p class="mg-err"><b>Imprecisão do adversário.</b> ${figurineText(opponentMistake)}</p>` : '';
  return `<li><div class="pl">${opponentMove} ${ownMove}${mistakeBadge}</div>${warning}<p>${figurineText(reason)}</p></li>`;
}

function moveButton(positionIndex, label) {
  const [, turn, , , , moveNumber] = session.positions[positionIndex - 1].fen.split(' ');
  const isShown = session.shownIndex === positionIndex;
  return `<button class="pl-mv ${isShown ? 'cur' : ''}" data-at="${positionIndex}">${moveNumber}${turn === 'w' ? '.' : '…'} ${label}</button>`;
}

function continueAgainstBot() {
  const play = findService(ServiceName.PLAY);
  if (!play) return;
  const { exercise, sans, color } = session;
  setMode(Mode.PLAY);
  play.openBotDialog({ sans: [...openingMovesOf(exercise), ...sans], color, name: exercise.t });
}
