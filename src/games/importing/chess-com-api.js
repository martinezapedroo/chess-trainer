/** API pública do Chess.com, só leitura. */

const API_URL = 'https://api.chess.com/pub/player/';
const REQUEST_TIMEOUT = 25000;
const MAX_MONTHS = 24;

export class HttpError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new HttpError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// o endereço é montado aqui: nada vindo da resposta decide para onde o site se conecta
const gamesUrl = (user, path) => `${API_URL}${encodeURIComponent(user.toLowerCase())}/games/${path}`;

export const monthPgnUrl = (user, { year, month }) => gamesUrl(user, `${year}/${month}/pgn`);

/** Meses com partidas, do mais novo para o mais antigo: [{ year, month }], os dois como texto. */
export async function fetchMonths(user) {
  const { archives = [] } = await getJson(gamesUrl(user, 'archives'));
  return archives.slice(-MAX_MONTHS).reverse()
    .map(url => /(\d{4})\/(\d\d)$/.exec(url))
    .filter(Boolean)
    .map(([, year, month]) => ({ year, month }));
}

/** Partidas do mês, da mais nova para a mais antiga. */
export async function fetchMonthGames(user, { year, month }) {
  const { games = [] } = await getJson(gamesUrl(user, `${year}/${month}`));
  return games.reverse();
}
