import { showToast } from '../shared/toast.js';
import { GameLibrary } from './game-library.js';
import { refreshIfIdle } from './screen.js';

/** As partidas deste navegador, usadas por toda a área. */
export const library = new GameLibrary({
  onReload: refreshIfIdle,
  onStorageFull: () => showToast('O navegador não deixou guardar as partidas: o espaço acabou.', { duration: 4500 }),
});
