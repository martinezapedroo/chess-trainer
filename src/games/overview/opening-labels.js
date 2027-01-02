import { OPENING_COURSES } from '../../data/courses.js';
import { wait } from '../../shared/dom.js';
import { ServiceName, findService } from '../../shared/services.js';
import { matchOpening } from '../analysis/opening-match.js';

const CHECK_INTERVAL = 100;
const MAX_CHECKS = 300;
const GAMES_BETWEEN_PAUSES = 8;
const COMPARED_PLIES = 30;
const MIN_COMMON_PLIES = 6;

/**
 * Dá nome à abertura de cada partida e compara com os cursos, em partes, para não travar a página.
 * Guarda na própria partida: o = { fam: família, varr: variante, ply, c: curso, left: linha de que o usuário saiu }.
 */
export async function labelOpenings(games, onProgress) {
  const pending = games.filter(game => !game.o);
  const describeOpening = await waitForOpeningBook();
  for (const [index, game] of pending.entries()) {
    if (index % GAMES_BETWEEN_PAUSES === 0) {
      onProgress(index, pending.length);
      await wait(0);
    }
    game.o = { ...describeOpening(game.sans), ...courseLabel(game) };
  }
}

/** A aba Jogar carrega os nomes das aberturas; a página ainda pode estar carregando. */
async function waitForOpeningBook() {
  for (let check = 0; check < MAX_CHECKS; check++) {
    const play = findService(ServiceName.PLAY);
    if (play) return play.describeOpening;
    await wait(CHECK_INTERVAL);
  }
  throw new Error('a base de aberturas não carregou');
}

function courseLabel({ sans, color }) {
  const match = matchOpening(sans.slice(0, COMPARED_PLIES), color, OPENING_COURSES);
  if (!match || match.common < MIN_COMMON_PLIES) return {};
  return { c: match.c, ...(match.left?.mine ? { left: match.left.line } : {}) };
}
