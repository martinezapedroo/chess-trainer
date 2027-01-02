import { Chess } from '../chess/chess.js';
import { StorageKey, readFlag } from '../shared/storage.js';

export const BOT_LEVELS = [
  { name: 'Iniciante', skill: 0, depth: 1, multipv: 4, blunderChance: 0.35 },
  { name: 'Casual', skill: 3, depth: 4, multipv: 3, blunderChance: 0.15 },
  { name: 'Clube', skill: 8, depth: 8 },
  { name: 'Forte', skill: 14, depth: 12 },
  { name: 'Máximo', skill: 20, depth: 18, movetime: 1500 },
];

export const Tab = Object.freeze({ POSITION: 'pos', OPENING: 'open', GAME: 'game' });

export const state = {
  game: new Chess(),
  startFen: null,           // null quando a partida começa da posição inicial
  line: [],                 // lances em SAN, inclusive os que ficam à frente quando se volta
  ply: 0,                   // posição exibida: depois de line[0..ply)
  lastMove: null,
  annotations: {},          // nota de cada lance, pelo número dele (1 = primeiro)

  myColor: 'w',
  isFlipped: false,
  selected: null,
  hoveredMove: null,        // sugestão sob o mouse, mostrada como seta
  tab: Tab.POSITION,

  isOpponentAutomatic: false,
  level: 1,
  bot: null,                // partida contra o bot: { level, name, over }
  hintsHiddenBeforeBot: null,

  areHintsHidden: false,    // modo treino
  isHintRevealed: false,
  isSuggestionListHidden: readFlag(StorageKey.HIDE_SUGGESTIONS, false),
  isPlanVisible: readFlag(StorageKey.SHOW_PLAN, true),
  areArrowsVisible: readFlag(StorageKey.SHOW_ARROWS, true),
};

const isBotGameRunning = () => Boolean(state.bot && !state.bot.over);

/** Partida contra o bot com as dicas escondidas: nada pode entregar a posição até ela acabar. */
export const isSecretGame = () => isBotGameRunning() && state.areHintsHidden;

export const isMyTurn = () => state.game.turn() === state.myColor;

export const areHintsBlocked = () =>
  state.areHintsHidden && !state.isHintRevealed && (state.bot ? isBotGameRunning() : isMyTurn());

export const isOpponentThinking = () => state.isOpponentAutomatic && !isMyTurn();

export const hasGame = () => Boolean(state.line.length || state.startFen);

const startsWithBlack = () => Boolean(state.startFen && state.startFen.split(' ')[1] === 'b');
const firstMoveNumber = () => Number(state.startFen && state.startFen.split(' ')[5]) || 1;
export const plyOffset = () => (startsWithBlack() ? 1 : 0);

export const colorOfPly = ply => ((ply + plyOffset()) % 2 === 1 ? 'w' : 'b');
export const moveNumberOfPly = ply => firstMoveNumber() + Math.floor((ply - 1 + plyOffset()) / 2);

/** A nota do lance, só se ela ainda for deste lance (a linha pode ter mudado). */
export function annotationOf(ply) {
  const annotation = state.annotations[ply];
  return annotation && annotation.san === state.line[ply - 1] ? annotation : null;
}

const MIN_PLIES_FOR_REPORT = 10;
/** O relatório precisa da partida desde a posição inicial. */
export const canCreateReport = () => !state.startFen && state.line.length >= MIN_PLIES_FOR_REPORT;
