const DATA_SAVED = 'datasaved';
const DATA_LOADED = 'dataloaded';

/** Chaves do localStorage. Mudar um valor aqui faz o usuário perder o que está salvo. */
export const StorageKey = Object.freeze({
  COURSES: 'xadrez-cursos-v1',
  TACTICS: 'xadrez-taticas-v1',
  MIDDLEGAME: 'xadrez-meio-jogo-v1',
  GAMES: 'xadrez-partidas-v1',
  APPEARANCE: 'xadrez-aparencia',
  GRADE_MOVES: 'xadrez-avaliar-lances',
  BOT: 'xadrez-bot',
  HIDE_SUGGESTIONS: 'xadrez-esconder-lances',
  SHOW_PLAN: 'xadrez-plano-posicao',
  SHOW_ARROWS: 'xadrez-setas',
  CURRENT_GAME: 'xadrez-partida',
  LAST_TRAINING: 'xadrez-treinar',
  ACCOUNT: 'xadrez-conta',
});

/** O navegador pode bloquear o armazenamento (modo privado, espaço cheio); nesse caso o site segue sem ele. */
export function readText(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

export function writeText(key, text) {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch (error) {
    return false;
  }
}

export function parseObject(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' ? value : null;
  } catch (error) {
    return null;
  }
}

export const readObject = key => parseObject(readText(key));
export const writeObject = (key, value) => writeText(key, JSON.stringify(value));

export const readFlag = (key, fallback) => {
  const text = readText(key);
  return text === null ? fallback : text !== '0';
};
export const writeFlag = (key, value) => writeText(key, value ? '1' : '0');

/** Algo que deve ir para a conta mudou neste aparelho. */
export const notifyDataSaved = () => document.dispatchEvent(new Event(DATA_SAVED));
export const onDataSaved = listener => document.addEventListener(DATA_SAVED, listener);

/** A conta ou outra aba trouxe dados novos para o armazenamento. */
export const notifyDataLoaded = () => document.dispatchEvent(new Event(DATA_LOADED));
export const onDataLoaded = listener => document.addEventListener(DATA_LOADED, listener);
