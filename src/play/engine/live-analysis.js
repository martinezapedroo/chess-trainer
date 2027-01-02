import { state } from '../state.js';
import { view } from '../view.js';
import { SearchTag, cacheEvaluation, cachedEvaluation, liveEngine } from './engines.js';

const LIVE_SEARCH = { tag: SearchTag.LIVE, multipv: 3, depth: 20, movetime: 9000 };
const SHALLOW_DEPTH = 6;
const RENDER_INTERVAL_MS = 180;
const SUGGESTION_DEPTH = 10;

export const EngineStatus = Object.freeze({ LOADING: 'loading', READY: 'ready', FAILED: 'failed' });

/** current: { fen, lines, depth } da posição exibida, ou null. */
export const analysis = { isOn: true, status: EngineStatus.LOADING, current: null };

let renderTimer = null;

export function startAnalysis() {
  if (!analysis.isOn || !liveEngine.ready) {
    view.engine();
    return;
  }
  liveEngine.cancel(SearchTag.LIVE);
  const fen = state.game.fen();
  const isOver = state.game.isGameOver();
  analysis.current = isOver ? null : previousAnalysis(fen);
  view.engine();
  if (!isOver) search(fen);
}

export function setEngineOn(isOn) {
  analysis.isOn = isOn;
  if (isOn) return;
  liveEngine.cancel(SearchTag.LIVE);
  analysis.current = null;
}

export const isAnalysisOfCurrentPosition = () => analysis.current?.fen === state.game.fen();

/** A análise já é funda o bastante para virar lista de sugestões? */
export const canSuggestFromEngine = () => Boolean(analysis.isOn && isAnalysisOfCurrentPosition()
  && analysis.current.lines.length && analysis.current.depth >= SUGGESTION_DEPTH);

function previousAnalysis(fen) {
  const cached = cachedEvaluation(fen);
  return cached && cached.lines ? { fen, lines: cached.lines, depth: cached.depth } : { fen, lines: [], depth: 0 };
}

async function search(fen) {
  const isStillCurrent = () => state.game.fen() === fen;
  const result = await liveEngine.run({
    ...LIVE_SEARCH, fen,
    onInfo: (lines, depth) => {
      const wouldGoBack = depth < SHALLOW_DEPTH && analysis.current.depth > depth;
      if (!isStillCurrent() || wouldGoBack) return;
      analysis.current = { fen, lines: [...lines], depth };
      cacheEvaluation(fen, { lines, depth });
      renderSoon();
    },
  });
  if (!result) return;
  cacheEvaluation(fen, result);
  if (!isStillCurrent()) return;
  analysis.current = { fen, lines: result.lines, depth: result.depth };
  view.engine();
}

function renderSoon() {
  renderTimer = renderTimer || setTimeout(() => {
    renderTimer = null;
    view.engine();
  }, RENDER_INTERVAL_MS);
}
