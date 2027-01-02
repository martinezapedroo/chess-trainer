import { BACK_ICON, byId, onClick } from '../../shared/dom.js';
import { formatEvaluation } from '../../shared/evaluation.js';
import { figurineText } from '../../shared/notation.js';
import { PIECES_WITH_ARTICLE, lowerColorName } from '../../shared/pieces.js';
import { gameFromSans } from '../../shared/position.js';
import { escapeHtml } from '../../shared/text.js';
import { explainMove } from '../analysis/explain-move.js';
import { dateText, describeMistake, numberedMove, opponentName, reasonsSentence } from '../game-text.js';
import { goBack } from '../navigation.js';
import { View, screen } from '../screen.js';
import {
  Comparison, MAX_STEPS, Stage, canAskHint, canPlay, compareWith, exercise, finishExercise, isReviewing, revealMove,
  startExercise, startNextExercise, takeHint, targetMove,
} from '../training/sequence-training.js';
import { continueAgainstBot } from './bot-link.js';

const ORIGIN_NAMES = { [View.HOME]: 'Minhas partidas', [View.REPORT]: 'Relatório', [View.OVERVIEW]: 'Relatório geral' };

export function renderTraining(panel) {
  const isDone = exercise.stage === Stage.DONE;
  byId('gstatus').innerHTML = isDone ? doneStatus() : playingStatus();
  panel.innerHTML = `<div class="panel tsess">${headerHtml()}${isDone ? doneHtml() : playingHtml()}${sourceHtml()}</div>`;
  onClick(panel, '#gexit, #gexit2', goBack);
  onClick(panel, '#ghint', takeHint);
  onClick(panel, '#gsol', revealMove);
  onClick(panel, '#gstop', finishExercise);
  onClick(panel, '[data-show]', ({ dataset }) => compareWith(dataset.show));
  onClick(panel, '#gnext', startNextExercise);
  onClick(panel, '#gagain', startExercise);
  onClick(panel, '#gbot', () => continueAgainstBot(exercise.entry.game, exercise.sequence.slice(0, exercise.startPly + 1)));
}

const headerHtml = () => `<div class="thead"><button class="linkbtn" id="gexit">${BACK_ICON}${ORIGIN_NAMES[exercise.origin]}</button><span class="tbadge n">${exercise.index + 1} de ${exercise.queue.length}</span></div>`;

function sourceHtml() {
  const { game } = exercise.entry;
  const date = dateText(game);
  return `<p class="muted small" style="margin-bottom:0">Da sua partida contra ${escapeHtml(opponentName(game))}${date ? `, em ${date}` : ''}.</p>`;
}

// ---------- procurando o lance ----------

function playingStatus() {
  if (exercise.stage === Stage.INTRO) return 'O adversário vai jogar…';
  if (isReviewing()) return 'Vendo uma posição anterior';
  if (exercise.stage === Stage.WAITING) return exercise.wrongSquare ? 'Tente outro lance' : 'Conferindo…';
  return `Sua vez · você joga de ${lowerColorName(exercise.color)}`;
}

function playingHtml() {
  const { stepNumber, target, message, hintLevel, stage } = exercise;
  const isFirst = stepNumber === 1;
  const { kind, html } = message || { kind: 'info', html: 'Você já esteve nesta posição e ela custou caro. O que jogar agora?' };
  const stopButton = isFirst ? '' : `<button class="btn sm" id="gstop" ${stage === Stage.PLAYING ? '' : 'disabled'}>Parar aqui</button>`;
  return `<h3 class="tlname">${isFirst ? 'Ache um lance melhor que o da partida' : 'Continue a sequência'}</h3>
        <p class="muted small" style="margin:0 0 8px">${target.isMate ? 'Sequência até o mate' : `Lance ${stepNumber} de até ${MAX_STEPS}`}</p>
        <div class="tmsg ${kind}" role="status">${html}</div>
        ${hintLevel ? hintHtml() : ''}
        <div class="row" style="margin-top:12px"><button class="btn sm" id="ghint" ${canAskHint() ? '' : 'disabled'}>${hintLevel ? 'Mostrar o lance' : 'Dica'}</button><button class="btn sm" id="gsol" ${canPlay() ? '' : 'disabled'}>${isFirst ? 'Ver a solução' : 'Ver este lance'}</button>${stopButton}</div>`;
}

function hintHtml() {
  const { san, piece, from } = targetMove();
  const text = exercise.hintLevel > 1
    ? `O lance é <b>${figurineText(san)}</b>.`
    : `Dica: jogue com <b>${PIECES_WITH_ARTICLE[piece]} de ${from}</b>.`;
  return `<div class="tmsg learn" style="margin-top:8px">${text}</div>`;
}

// ---------- exercício concluído ----------

function doneStatus() {
  const { shownIndex, sans } = screen;
  if (shownIndex === exercise.startPly) return 'Posição do exercício';
  return shownIndex < exercise.startPly ? 'Vendo uma posição anterior' : `Depois de ${numberedMove(shownIndex, sans[shownIndex - 1])}`;
}

function doneHtml() {
  const { steps, firstMove, isLast, entry: { mistake } } = exercise;
  return `<h3 class="tlname">${doneTitle(firstMove)}</h3>
        <div class="row">${isLast ? '<button class="btn primary" id="gexit2">Concluir</button>' : '<button class="btn primary" id="gnext">Próxima posição</button>'}<button class="btn" id="gagain">Repetir</button><button class="btn" id="gbot">Jogar daqui contra o bot</button></div>
        <h4 class="sec">Por que funciona</h4><ol class="gwhy">${steps.map(stepItem).join('')}</ol>
        <h4 class="sec">E na partida</h4><p>${describeMistake(mistake)}${missedReplyText(exercise.entry)}</p>
        <div class="gcmp">${evaluationAfter(steps[0].san, steps[0].evaluation)}${evaluationAfter(mistake.san, mistake.a)}</div>
        <div class="gwho" role="group" aria-label="Ver no tabuleiro">${comparisonButton(Comparison.SEQUENCE, 'Ver a sequência')}${mistake.rep.length ? comparisonButton(Comparison.GAME, 'Ver o lance da partida') : ''}</div>
        <p class="muted small">Use Avançar e Voltar para ver os lances no tabuleiro.${firstMove.wasHelped ? ' Como o primeiro lance teve ajuda, a posição continua na lista.' : ''}</p>`;
}

function doneTitle({ wasShown, wasHelped, isClean }) {
  if (wasShown) return 'A solução';
  if (wasHelped) return 'Resolvido com dica';
  return isClean ? 'Certo de primeira' : 'Você achou';
}

function stepItem({ ply, san, reasons, wasShown, isAlternative, best }) {
  const shownBadge = wasShown ? ' <span class="tbadge n">mostrado</span>' : '';
  const why = reasons.length
    ? figurineText(reasonsSentence(reasons))
    : 'Sem golpe imediato: é o lance que deixa a posição melhor, segundo o motor.';
  const preferred = isAlternative ? ` <span class="muted">O motor prefere ${figurineText(best)}.</span>` : '';
  return `<li><b>${numberedMove(ply, san)}</b>${shownBadge} ${why}${preferred}</li>`;
}

/** O outro lado da comparação: o que o lance da partida permitia, quando o texto do erro não diz. */
function missedReplyText({ game, mistake }) {
  if (mistake.txt || !mistake.rep.length) return '';
  const fenAfterMistake = gameFromSans(game.sans.slice(0, mistake.ply)).fen();
  const reasons = explainMove(fenAfterMistake, mistake.rep);
  return reasons.length ? ` Ele podia responder <b>${figurineText(mistake.rep[0])}</b>, que ${figurineText(reasonsSentence(reasons))}` : '';
}

const evaluationAfter = (san, evaluation) => `<div><span>Com ${figurineText(san)}</span><b>${formatEvaluation(evaluation)}</b></div>`;

function comparisonButton(comparison, label) {
  const isSelected = exercise.comparison === comparison;
  return `<button class="btn sm ${isSelected ? 'soft' : ''}" data-show="${comparison}" aria-pressed="${isSelected}">${label}</button>`;
}
