import { byId, onClick } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { colorName } from '../../shared/pieces.js';
import { gameFromSans } from '../../shared/position.js';
import { escapeHtml } from '../../shared/text.js';
import { showToast } from '../../shared/toast.js';
import { openReport } from '../bot/bot-game.js';
import { helperEngine } from '../engine/engines.js';
import { goToPly } from '../game-session.js';
import { parseGameText } from '../game-text.js';
import { gradePly } from '../grading.js';
import { GRADES, MISTAKE_GRADES, isMistake } from '../move-grading.js';
import { openLoadedGame } from '../new-game.js';
import { replaceGame } from '../saved-game.js';
import { annotationOf, canCreateReport, colorOfPly, isSecretGame, moveNumberOfPly, state } from '../state.js';
import { view } from '../view.js';

const KEY_MOMENTS = 6;

export const gameTab = {
  html: () => [reviewHtml(), reportHtml(), pgnHtml()].join(''),
  bind() {
    const tab = byId('tabbody');
    byId('review').onclick = reviewGame;
    byId('copypgn').onclick = copyPgn;
    byId('loadbtn').onclick = loadPastedGame;
    onClick(tab, '#toreport', openReport);
    onClick(tab, '[data-goto]', ({ dataset }) => goToPly(Number(dataset.goto)));
  },
};

// ---------- revisão ----------

function reviewHtml() {
  return `<h4 class="sec" style="margin-top:0">Revisão da partida (Stockfish)</h4>
    <div class="row"><button class="btn primary" id="review"${isSecretGame() ? ' disabled style="cursor:default"' : ''}>Analisar a partida inteira</button><span id="revprog" class="muted small"></span></div>${reviewSummaryHtml()}`;
}

function reviewSummaryHtml() {
  if (isSecretGame()) return '<p class="muted small">A revisão fica disponível quando a partida acabar ou quando você clicar em "Encerrar e analisar".</p>';
  const moves = gradedMoves();
  if (!moves.length) return '<p class="muted small">A revisão classifica cada lance (teoria, melhor, imprecisão, erro, capivarada) e mostra onde você saiu do plano.</p>';
  const isComplete = moves.length >= state.line.length;
  return accuracyTableHtml(moves) + keyMomentsHtml(moves, isComplete);
}

const gradedMoves = () => state.line
  .map((san, index) => ({ ply: index + 1, color: colorOfPly(index + 1), annotation: annotationOf(index + 1) }))
  .filter(({ annotation }) => annotation);

const accuracyTableHtml = moves =>
  `<table class="rev"><tr><th></th><th>Precisão</th><th>?! Imprecisões</th><th>? Erros</th><th>?? Capivaradas</th></tr>${accuracyRow(moves, 'w')}${accuracyRow(moves, 'b')}</table>`;

function accuracyRow(moves, color) {
  const annotations = moves.filter(move => move.color === color).map(move => move.annotation);
  const total = annotations.reduce((sum, { acc }) => sum + acc, 0);
  const accuracy = annotations.length ? Math.round(total / annotations.length) : '–';
  const mistakes = MISTAKE_GRADES.map(gradeId =>
    `<td class="${GRADES[gradeId].css}">${annotations.filter(({ k }) => k === gradeId).length}</td>`);
  return `<tr><td>${colorName(color)}${color === state.myColor ? ' (você)' : ''}</td><td><b>${accuracy}%</b></td>${mistakes.join('')}</tr>`;
}

function keyMomentsHtml(moves, isComplete) {
  const mistakes = moves
    .filter(({ color, annotation }) => color === state.myColor && isMistake(annotation.k))
    .sort((a, b) => b.annotation.loss - a.annotation.loss)
    .slice(0, KEY_MOMENTS)
    .sort((a, b) => a.ply - b.ply);
  if (!mistakes.length) return isComplete ? '<p class="small">Nenhum erro seu nesta partida.</p>' : '';
  return `<h4 class="sec">Seus momentos-chave</h4><ul class="keym">${mistakes.map(keyMomentItem).join('')}</ul><p class="muted small">Clique para voltar à posição e tentar achar o lance certo.</p>`;
}

function keyMomentItem({ ply, color, annotation: { k: gradeId, san, best } }) {
  const { css, symbol, name } = GRADES[gradeId];
  return `<li><button class="linkbtn" data-goto="${ply - 1}">Lance ${moveNumberOfPly(ply)}${color === 'w' ? '.' : '…'} ${figurineMove(san)}</button> <span class="${css}">${symbol} ${name}</span> · melhor era <b>${best ? figurineMove(best) : '?'}</b></li>`;
}

async function reviewGame() {
  const total = state.line.length;
  if (!helperEngine.ready) {
    showToast('O motor ainda não carregou.');
    return;
  }
  if (!total) {
    showToast('Jogue alguns lances primeiro.');
    return;
  }
  const button = byId('review');
  const progress = byId('revprog');
  button.disabled = true;
  for (let ply = 1; ply <= total && state.line.length === total; ply++) {
    progress.textContent = `Analisando lance ${moveNumberOfPly(ply)} (${ply}/${total})…`;
    if (!annotationOf(ply)) await gradePly(ply);
  }
  progress.textContent = '';
  button.disabled = false;
  view.panels();
}

// ---------- relatório e PGN ----------

const reportHtml = () => (isSecretGame() || !canCreateReport() ? '' : '<h4 class="sec">O que treinar depois desta partida</h4><p class="small" style="margin:0">O relatório mostra seus erros mais caros e monta exercícios com as suas próprias posições.</p><div class="row"><button class="btn soft" id="toreport">Criar relatório</button></div>');

const fullPgn = () => gameFromSans(state.line, state.startFen).pgn();

const pgnHtml = () => `<h4 class="sec">PGN</h4><div class="pgn-box"><textarea id="pgn" readonly>${escapeHtml(fullPgn())}</textarea>
    <div class="row"><button class="btn" id="copypgn">Copiar PGN</button><span class="muted small">Cole no Chess.com → Analisar → Carregar PGN.</span></div></div>
    <h4 class="sec">Carregar uma posição (FEN) ou partida (PGN)</h4>
    <textarea id="loadtxt" placeholder="Cole aqui um PGN ou FEN (por exemplo, uma partida sua exportada do Chess.com)"></textarea>
    <div class="row"><button class="btn" id="loadbtn">Carregar</button><span id="loadmsg" class="muted small"></span></div>`;

async function copyPgn() {
  try {
    await navigator.clipboard.writeText(fullPgn());
    showToast('PGN copiado!');
  } catch (error) {
    byId('pgn').select(); // sem acesso à área de transferência, deixa o texto pronto para copiar
  }
}

function loadPastedGame() {
  const text = byId('loadtxt').value.trim();
  if (!text) return;
  let loaded;
  try {
    loaded = parseGameText(text);
  } catch (error) {
    byId('loadmsg').textContent = 'Não consegui ler esse PGN/FEN.';
    return;
  }
  replaceGame('Carregado.', () => openLoadedGame(loaded), { alwaysNotify: true });
}
