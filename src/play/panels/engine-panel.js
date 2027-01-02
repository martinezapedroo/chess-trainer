import { byId, onClick } from '../../shared/dom.js';
import { scoreToCentipawns, winChance } from '../../shared/evaluation.js';
import { figurineMove } from '../../shared/notation.js';
import { moveFromUci, movesFromUciLine } from '../../shared/position.js';
import { escapeHtml } from '../../shared/text.js';
import { explainScore, formatScore } from '../engine/evaluation-text.js';
import { liveEngine } from '../engine/engines.js';
import { EngineStatus, analysis, setEngineOn, startAnalysis } from '../engine/live-analysis.js';
import { playMove } from '../game-session.js';
import { setHoveredMove } from '../play-board.js';
import { areHintsBlocked, isMyTurn, isOpponentThinking, state } from '../state.js';
import { refresh } from '../view.js';

const IDEA_PLIES = 10;
const IDEA_MOVES = 5;
const LINE_PLIES = 8;
let areLinesVisible = false;

export function renderEnginePanel() {
  renderEvaluationBar();
  const panel = byId('engine');
  panel.innerHTML = `<div class="eng-head"><h3>Stockfish</h3><label class="tog sm"><input type="checkbox" id="engon" ${analysis.isOn ? 'checked' : ''}> ligado</label></div>${bodyHtml()}`;
  byId('engon').onchange = ({ target }) => {
    setEngineOn(target.checked);
    refresh();
    startAnalysis();
  };
  onClick(panel, '#toglines', () => {
    areLinesVisible = !areLinesVisible;
    renderEnginePanel();
  });
  bindLines(panel);
}

function renderEvaluationBar() {
  const bar = byId('evalbar');
  bar.hidden = !analysis.isOn;
  if (!analysis.isOn) return;
  bar.classList.toggle('flip', state.isFlipped);
  const best = analysis.current?.lines[0];
  const isHidden = areHintsBlocked();
  const whiteShare = best && !isHidden ? winChance(scoreToCentipawns(best)) : 50;
  const label = byId('evallabel');
  byId('evalfill').style.height = `${whiteShare}%`;
  label.textContent = isHidden ? '?' : best ? formatScore(best) : '…';
  label.className = whiteShare >= 50 ? 'lw' : 'lb';
}

const note = text => `<p class="muted small">${text}</p>`;

function bodyHtml() {
  if (!analysis.isOn) return note('Motor desligado. As sugestões fora da teoria usam a heurística simples.');
  if (analysis.status === EngineStatus.FAILED) return note('Não foi possível carregar o motor neste navegador. O site continua funcionando com a heurística simples.');
  if (analysis.status === EngineStatus.LOADING) return note('Carregando o motor…');
  if (state.game.isGameOver()) return note('Partida encerrada.');
  if (areHintsBlocked()) {
    return note(state.bot
      ? 'Avaliação escondida durante a partida. Para ver, peça a dica na sua vez.'
      : 'Modo treino: a avaliação fica escondida até você pedir a dica.');
  }
  if (!analysis.current?.lines.length) return note('Analisando…');
  return analysisHtml(analysis.current);
}

const signClass = line => (scoreToCentipawns(line) >= 0 ? 'pos' : 'neg');

function analysisHtml({ fen, lines, depth }) {
  const [best] = lines;
  const compatibility = liveEngine.kind === 'asm' ? ' · versão compatível (mais lenta)' : '';
  const ideas = movesFromUciLine(fen, best.pv, IDEA_PLIES)
    .filter(move => move.color === state.game.turn())
    .slice(0, IDEA_MOVES)
    .map(move => figurineMove(move.san));
  return `<div class="eng-eval"><span class="big ${signClass(best)}">${formatScore(best)}</span><span>${escapeHtml(explainScore(best, state.myColor))}<br><span class="muted small">profundidade ${depth}${compatibility}</span></span></div>
    <p class="eng-plan"><b>Ideia do motor para ${isMyTurn() ? 'você' : 'o oponente'}:</b> ${ideas.join(' → ')}</p>
    <button class="linkbtn" id="toglines">${areLinesVisible ? 'Esconder' : 'Ver'} as 3 melhores linhas</button>
    ${areLinesVisible ? `<ol class="eng-lines">${lines.map((line, index) => lineHtml(line, index, fen)).join('')}</ol>` : ''}`;
}

function lineHtml(line, index, fen) {
  const moves = movesFromUciLine(fen, line.pv, LINE_PLIES).map((move, position) => numberedMove(move, position === 0));
  return `<li data-i="${index}"><span class="ls ${signClass(line)}">${formatScore(line)}</span> ${moves.join(' ')}</li>`;
}

function numberedMove({ san, color, before }, isFirst) {
  const number = before.split(' ')[5];
  const showsNumber = color === 'w' || isFirst;
  return `${showsNumber ? `<span class="mn2">${number}${color === 'w' ? '.' : '…'}</span>` : ''}${figurineMove(san)}`;
}

function bindLines(panel) {
  panel.querySelectorAll('.eng-lines li').forEach(item => {
    const { fen, lines } = analysis.current;
    const move = moveFromUci(fen, lines[item.dataset.i].pv[0]);
    item.onmouseenter = () => setHoveredMove(move);
    item.onmouseleave = () => setHoveredMove(null);
    item.onclick = () => { if (move && !isOpponentThinking()) playMove(move.san); };
  });
}
