import { byId, onClick } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { moveFromUci, sansFromUciLine } from '../../shared/position.js';
import { StorageKey, notifyDataSaved, writeFlag } from '../../shared/storage.js';
import { escapeHtml } from '../../shared/text.js';
import { MoveQuality } from '../analysis/move-scoring.js';
import { scoredMoves } from '../analysis/scored-moves.js';
import { analysis, canSuggestFromEngine } from '../engine/live-analysis.js';
import { formatScore } from '../engine/evaluation-text.js';
import { scoreToCentipawns } from '../../shared/evaluation.js';
import { playMove } from '../game-session.js';
import { currentOpening, suggestBookMoves } from '../openings/current-opening.js';
import { describeTransition } from '../openings/opening-names.js';
import { renderPlayArrows, setHoveredMove, setSuggestedMoves } from '../play-board.js';
import { areHintsBlocked, isMyTurn, isOpponentThinking, state } from '../state.js';
import { view } from '../view.js';

const FEW_BOOK_MOVES = 3;
const BOOK_ARROWS = 3;
const OTHER_ARROWS = 2;
const HEURISTIC_MOVES = 4;
const HIDE_BUTTON = '<button class="btn sm" id="sugtoggle" aria-expanded="true">Esconder</button>';

let followsEngine = false;

/** A lista vem do motor e precisa ser refeita quando a análise avança? */
export const areSuggestionsFollowingEngine = () => followsEngine;

export function renderSuggestions() {
  const suggestions = chooseSuggestions();
  followsEngine = Boolean(suggestions.followsEngine);
  setSuggestedMoves(suggestions.arrows || []);
  byId('suggest').innerHTML = suggestions.html;
  bindPanel();
  renderPlayArrows();
}

/** { html, arrows, followsEngine }: o que o painel mostra na posição atual. */
function chooseSuggestions() {
  if (state.game.isGameOver()) {
    return { html: '<h3>Fim de partida</h3><p class="muted">Clique em "Nova partida" para jogar de novo, ou desfaça lances para revisar.</p>' };
  }
  if (state.isSuggestionListHidden) {
    return { html: '<div class="eng-head"><h3>Sugestões de lances</h3><button class="btn sm" id="sugtoggle" aria-expanded="false">Mostrar</button></div><p class="muted small">Escondidas, junto com as setas do tabuleiro.</p>' };
  }
  if (areHintsBlocked() && !isMyTurn()) {
    return { html: header('Sugestões de lances', 'Vez do bot. As dicas estão escondidas durante a partida.') };
  }
  const suggestions = fromBestSource();
  if (!areHintsBlocked()) {
    return { ...suggestions, html: `${suggestions.header}<ul class="sug">${suggestions.items}</ul><p class="muted small">Passe o mouse para ver a seta; clique para jogar o lance.</p>` };
  }
  return {
    followsEngine: suggestions.followsEngine,
    html: `${suggestions.header}<button class="btn reveal" id="reveal">Mostrar dica</button><p class="muted small">Modo treino: pense primeiro, depois confira.</p>`,
  };
}

const header = (title, note) => `<div class="eng-head"><h3>${title}</h3>${HIDE_BUTTON}</div><p class="muted small">${note}</p>`;

function fromBestSource() {
  const bookMoves = suggestBookMoves();
  if (bookMoves.length) return fromBook(bookMoves);
  return { followsEngine: true, ...(canSuggestFromEngine() ? fromEngine() : fromHeuristic()) };
}

// ---------- teoria ----------

function fromBook(bookMoves) {
  const { opening } = currentOpening();
  const openingName = opening ? opening[1] : '';
  const missing = FEW_BOOK_MOVES - bookMoves.length;
  return {
    header: header(
      isMyTurn() ? 'Seus lances principais (teoria)' : 'Respostas mais comuns do oponente',
      bookMoves[0].isMeasured ? '% aproximada em partidas online' : 'Peso na teoria (quanto mais linhas, mais jogado)',
    ),
    items: bookMoves.map(move => bookItem(move, openingName)).join('') + (missing > 0 ? extraIdeas(bookMoves, missing + 1) : ''),
    arrows: bookMoves.slice(0, BOOK_ARROWS).map(({ san }) => findLegalMove(san)),
  };
}

function bookItem({ san, share, isMeasured, percentage, leadsTo }, openingName) {
  const losesMaterial = scoredMoves().find(({ move }) => move.san === san)?.quality === MoveQuality.BAD;
  const warning = losesMaterial ? ' class="h-bad" title="A heurística acha que este lance perde material"' : '';
  const percentageText = isMeasured ? `~${percentage >= 1 ? Math.round(percentage) : '<1'}%` : '';
  const transition = leadsTo ? `<span class="leads">→ ${escapeHtml(describeTransition(leadsTo, openingName))}</span>` : '';
  return `<li data-san="${escapeHtml(san)}"${warning}><span class="mv">${figurineMove(san)}</span>
    <span class="bar"><i style="width:${Math.max(4, share * 100)}%"></i></span><span class="pct">${percentageText}</span>
    ${transition}</li>`;
}

function extraIdeas(bookMoves, limit) {
  const bookSans = bookMoves.map(({ san }) => san);
  const ideas = scoredMoves()
    .filter(({ move, quality }) => !bookSans.includes(move.san) && quality !== MoveQuality.BAD)
    .slice(0, limit);
  return ideas.length ? `<li class="sub">Outras boas ideias (fora da base de aberturas)</li>${ideas.map(heuristicItem).join('')}` : '';
}

// ---------- motor ----------

function fromEngine() {
  const { fen, lines } = analysis.current;
  const suggestions = lines
    .map((line, index) => ({ line, move: moveFromUci(fen, line.pv[0]), isBest: index === 0 }))
    .filter(({ move }) => move);
  return {
    header: header(
      isMyTurn() ? 'Melhores lances para você' : 'Melhores lances do oponente',
      'Fora da teoria. Lances do Stockfish, com o porquê em palavras.',
    ),
    items: suggestions.map(suggestion => engineItem(suggestion, fen)).join(''),
    arrows: suggestions.slice(0, OTHER_ARROWS).map(({ move }) => move),
  };
}

function engineItem({ line, move, isBest }, fen) {
  const reasons = (scoredMoves().find(scored => scored.move.san === move.san)?.reasons || [])
    .filter(reason => !/^Perde material|Permite mate/.test(reason)); // o motor já conferiu que não perde
  const sequel = sansFromUciLine(fen, line.pv, 5).slice(1).map(figurineMove).join(' ');
  const sign = scoreToCentipawns(line) >= 0 ? 'pos' : 'neg';
  return `<li data-san="${escapeHtml(move.san)}" class="eng${isBest ? ' h-good' : ''}"><span class="mv">${figurineMove(move.san)}</span>
    <span class="why">${joinReasons(reasons, 'Melhora a posição')}${sequel ? ` <span class="pvf">· seguimento: ${sequel}</span>` : ''}</span><span class="pct sc ${sign}">${formatScore(line)}</span></li>`;
}

// ---------- heurística ----------

function fromHeuristic() {
  const ideas = scoredMoves().slice(0, HEURISTIC_MOVES);
  return {
    header: header(
      isMyTurn() ? 'Ideias de lances para você' : 'Lances prováveis do oponente',
      `Fora da teoria. ${analysis.isOn ? 'Enquanto o motor analisa: ' : ''}sugestões de uma heurística simples (material, segurança e princípios).`,
    ),
    items: ideas.map(heuristicItem).join(''),
    arrows: ideas.slice(0, OTHER_ARROWS).map(({ move }) => move),
  };
}

const heuristicItem = ({ move, quality, reasons }) =>
  `<li data-san="${escapeHtml(move.san)}" class="h-${quality}"><span class="mv">${figurineMove(move.san)}</span>
    <span class="why">${joinReasons(reasons, 'Lance útil')}</span></li>`;

const joinReasons = (reasons, fallback) => reasons.slice(0, 2).map(escapeHtml).join(' · ') || fallback;

// ---------- interação ----------

const findLegalMove = san => state.game.moves({ verbose: true }).find(move => move.san === san);

function bindPanel() {
  const panel = byId('suggest');
  onClick(panel, '#sugtoggle', () => setListHidden(!state.isSuggestionListHidden));
  onClick(panel, '#reveal', () => {
    state.isHintRevealed = true;
    view.board();
    view.panels();
  });
  panel.querySelectorAll('li[data-san]').forEach(item => {
    const { san } = item.dataset;
    const move = findLegalMove(san);
    item.onmouseenter = () => setHoveredMove(move);
    item.onmouseleave = () => setHoveredMove(null);
    item.onclick = () => { if (!isOpponentThinking()) playMove(san); };
  });
}

function setListHidden(isHidden) {
  state.isSuggestionListHidden = isHidden;
  state.hoveredMove = null;
  writeFlag(StorageKey.HIDE_SUGGESTIONS, isHidden);
  notifyDataSaved();
  renderSuggestions();
  byId('sugtoggle').focus();
}
