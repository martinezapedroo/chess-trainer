import { OPENING_COURSES } from '../data/courses.js';
import { analyzeGame } from './analysis/analyze-game.js';
import { enginePool } from './engine-pool.js';
import { library } from './library.js';
import { refresh, screen } from './screen.js';

const DEPTHS = { scan: 14, confirm: 18 };
const DEPTHS_ON_SLOW_ENGINE = { scan: 10, confirm: 12 };

/** Análise em andamento: { finished, total, share: parte da partida atual (0 a 1), isStopped }, ou null. */
export let analysisRun = null;

const listeners = { progressed() {}, gameAnalyzed() {}, finished() {} };
export const connectAnalysis = implementation => Object.assign(listeners, implementation);

export async function startAnalysis() {
  if (analysisRun || !library.hasUnanalyzed) return;
  const games = library.waitingGames;
  const run = { finished: 0, total: games.length, share: 0, isStopped: false };
  analysisRun = run;
  refresh();
  await enginePool.load();
  if (run.isStopped) return;
  if (enginePool.isEmpty) {
    analysisRun = null;
    screen.notes = ['O motor de análise não carregou neste navegador. Recarregue a página e tente de novo.'];
    refresh();
    return;
  }
  for (const game of games) {
    await analyze(game, run);
    if (run.isStopped) return;
  }
  analysisRun = null;
  const arrivedDuringRun = library.hasUnanalyzed && games.every(game => game.r);
  if (arrivedDuringRun) startAnalysis();
  else listeners.finished(games);
}

async function analyze(game, run) {
  const report = await analyzeGame(game, game.color, (fen, options) => enginePool.evaluate(fen, options), {
    courses: OPENING_COURSES,
    depths: enginePool.isSlow ? DEPTHS_ON_SLOW_ENGINE : DEPTHS,
    isCancelled: () => run.isStopped,
    onProgress: share => {
      run.share = share;
      listeners.progressed();
    },
  });
  if (run.isStopped) return;
  if (report) {
    game.r = report;
    library.save();
  }
  run.finished++;
  run.share = 0;
  listeners.gameAnalyzed();
}

export function stopAnalysis() {
  if (!analysisRun) return;
  analysisRun.isStopped = true;
  analysisRun = null;
  enginePool.cancelAll();
  refresh();
}
