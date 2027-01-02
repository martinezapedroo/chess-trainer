import { Ending, MistakeCategory, Phase } from '../categories.js';
import { hasResult, isLoss, isWin } from './results.js';

const CLEAR_ADVANTAGE = 300;

/** Posições ganhas (3 peões ou mais, na minha vez, em dois lances seguidos) e quantas viraram vitória. */
export function winningPositions(games) {
  const winning = games.filter(game => game.r && hasResult(game)).filter(hadClearAdvantage);
  return { total: winning.length, won: winning.filter(isWin).length };
}

function hadClearAdvantage({ color, r: report }) {
  const firstPly = color === 'w' ? 0 : 1;
  const myTurns = report.ev.filter((_, ply) => ply % 2 === firstPly);
  return myTurns.some((evaluation, index) => evaluation >= CLEAR_ADVANTAGE && myTurns[index + 1] >= CLEAR_ADVANTAGE);
}

/** Parte da posição perdida em cada fase (0 a 100), contando todos os lances ruins; null se não houver nenhum. */
export function lossByPhase(games) {
  const totals = { [Phase.OPENING]: 0, [Phase.MIDDLEGAME]: 0, [Phase.ENDGAME]: 0 };
  games.filter(game => game.r).flatMap(game => game.r.errs).forEach(mistake => { totals[phaseOf(mistake)] += mistake.loss; });
  const sum = Object.values(totals).reduce((total, loss) => total + loss, 0);
  return sum ? Object.fromEntries(Object.entries(totals).map(([phase, loss]) => [phase, (loss / sum) * 100])) : null;
}

/** Relatórios antigos não guardavam a fase. */
function phaseOf({ phase, cat }) {
  if (phase) return phase;
  return [MistakeCategory.OPENING, MistakeCategory.ENDGAME].includes(cat) ? cat : Phase.MIDDLEGAME;
}

const KNOWN_ENDINGS = [Ending.MATE, Ending.TIME, Ending.RESIGNATION];

/** Quantas vitórias e derrotas terminaram de cada jeito: [{ ending, count }]. */
export function endingsByResult(games) {
  const countEndings = selected => [...KNOWN_ENDINGS, Ending.UNKNOWN].map(ending => ({
    ending,
    count: selected.filter(({ end }) => (KNOWN_ENDINGS.includes(end) ? end : Ending.UNKNOWN) === ending).length,
  })).filter(({ count }) => count);
  return { wins: countEndings(games.filter(isWin)), losses: countEndings(games.filter(isLoss)) };
}
