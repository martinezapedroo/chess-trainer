import { positionsFromSans } from '../shared/position.js';

/** O que está na tela de Minhas partidas. Quem muda o estado chama refresh(); quem desenha fica em index.js. */

export const View = Object.freeze({ HOME: 'home', SIDES: 'who', OVERVIEW: 'overview', REPORT: 'report', TRAINING: 'train' });
export const LIST_VIEWS = [View.HOME, View.SIDES, View.OVERVIEW];

export const screen = {
  view: View.HOME,
  sans: [],                // linha mostrada no tabuleiro
  positions: [],           // positions[0] = posição inicial
  shownIndex: 0,
  isFlipped: false,
  game: null,              // partida do relatório aberto
  reportOrigin: null,      // View.OVERVIEW quando o relatório foi aberto de lá
  featuredMistake: null,   // erro em destaque ao lado da lista de partidas
  overviewFocus: { color: '', opening: '' }, // recorte do relatório geral
  openingOnBoard: '',      // abertura escolhida no relatório geral
  notes: [],               // avisos sobre as partidas enviadas
  isListExpanded: false,
};

const listeners = { changed() {}, listShown() {}, boardShown() {}, reloaded() {} };
export const connectScreen = implementation => Object.assign(listeners, implementation);

export const refresh = () => listeners.changed();
export const refreshIfIdle = () => listeners.reloaded();
export const scrollToList = () => listeners.listShown();
export const scrollToBoard = () => listeners.boardShown();

export function showLine(sans, shownIndex = 0) {
  Object.assign(screen, { sans, positions: positionsFromSans(sans), shownIndex });
}

export const clearBoard = () => Object.assign(screen, { sans: [], positions: [], shownIndex: 0, isFlipped: false });

export const shownPosition = () => screen.positions[screen.shownIndex];
export const lastIndex = () => screen.positions.length - 1;
