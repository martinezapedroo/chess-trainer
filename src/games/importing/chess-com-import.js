import { wait } from '../../shared/dom.js';
import { pluralize, twoDigits } from '../../shared/text.js';
import { startAnalysis } from '../analysis-run.js';
import { ANALYSIS_BATCH } from '../game-library.js';
import { library } from '../library.js';
import { View, refresh, screen } from '../screen.js';
import { fetchMonthGames, fetchMonths, monthPgnUrl } from './chess-com-api.js';
import { identifyPlayer } from './identify-player.js';
import { PgnError, parsePgn } from './pgn.js';

export const MAX_GAMES = 200;
export const PACES = { rapid: 'Rápidas', blitz: 'Blitz', bullet: 'Bullet' };
export const ALL_PACES = 'all';
const CORRESPONDENCE_PACE = 'daily';

const USER_NAME = /^[\w-]{2,40}$/;
const PROFILE_URL = /chess\.com\/(?:[a-z-]+\/)?member\/([\w-]+)/i;
const OVERLAP_SECONDS = 2 * 86400; // partidas podem demorar para aparecer na API
const GAMES_BETWEEN_PAUSES = 8;

/** user e pace: o que está no formulário; job: busca em andamento { text, isStopped }; help: link para baixar o mês à mão. */
export const importForm = { user: null, pace: null, job: null, help: null };

const listeners = { progressed() {} };
export const connectImport = implementation => Object.assign(listeners, implementation);

const userNameFrom = text => (PROFILE_URL.exec(text)?.[1] ?? text).trim().replace(/^@/, '');

export async function importFromChessCom(text, pace) {
  if (importForm.job) return;
  const user = userNameFrom(text);
  Object.assign(importForm, { user, help: null });
  if (!USER_NAME.test(user)) {
    screen.notes = ['Digite só o seu nome de usuário do Chess.com.'];
    refresh();
    return;
  }
  const job = { text: 'Procurando suas partidas…', isStopped: false };
  importForm.job = job;
  screen.notes = [];
  refresh();

  const previous = previousImport(user, pace);
  const search = await searchGames({ user, pace, job, since: previous ? previous.last - OVERLAP_SECONDS : 0 });
  if (job.isStopped) return;
  const reading = await readGames(search.games, user, job);
  if (job.isStopped) return;

  importForm.job = null;
  finishImport({ user, pace, previous, search, reading });
}

export function stopImport() {
  if (!importForm.job) return;
  importForm.job.isStopped = true;
  importForm.job = null;
  refresh();
}

function previousImport(user, pace) {
  const last = library.lastImport;
  return last && last.user.toLowerCase() === user.toLowerCase() && last.pace === pace ? last : null;
}

function report(job, text) {
  job.text = text;
  listeners.progressed(text);
}

// ---------- buscar ----------

/** error fica preenchido quando a busca para no meio; o que já veio é aproveitado. */
async function searchGames({ user, pace, job, since }) {
  const search = { games: [], seen: 0, hasFoundUser: false, lastMonth: null, error: null };
  try {
    const months = await fetchMonths(user);
    search.hasFoundUser = true;
    for (const month of months) {
      if (job.isStopped || isAlreadyImported(month, since)) break;
      search.lastMonth = month;
      report(job, `Buscando ${month.month}/${month.year}… ${pluralize(search.games.length, 'partida')} até agora`);
      const games = await fetchMonthGames(user, month);
      search.seen += games.length;
      search.games.push(...games.filter(game => isWanted(game, pace, since)));
      if (search.games.length >= MAX_GAMES) break;
    }
  } catch (error) {
    search.error = error;
  }
  search.games = search.games.sort((a, b) => b.end_time - a.end_time).slice(0, MAX_GAMES);
  return search;
}

const isAlreadyImported = ({ year, month }, since) => since > 0 && Date.UTC(Number(year), Number(month), 1) / 1000 < since;

function isWanted(game, pace, since) {
  const isRightPace = pace === ALL_PACES ? game.time_class !== CORRESPONDENCE_PACE : game.time_class === pace;
  return game.rules === 'chess' && Boolean(game.pgn) && game.end_time > since && isRightPace;
}

// ---------- ler e guardar ----------

async function readGames(remoteGames, user, job) {
  const reading = { added: [], rejected: 0, userName: null };
  for (const [index, remoteGame] of remoteGames.entries()) {
    if (index % GAMES_BETWEEN_PAUSES === 0) {
      report(job, `Lendo os lances… ${index} de ${remoteGames.length}`);
      await wait(0); // deixa a página respirar
      if (job.isStopped) break;
    }
    readGame(remoteGame, user, reading);
  }
  return reading;
}

function readGame(remoteGame, user, reading) {
  const game = parseOrNull(remoteGame.pgn);
  if (!game) {
    reading.rejected++;
    return;
  }
  const isUser = player => player.username.toLowerCase() === user.toLowerCase();
  const { white, black } = remoteGame;
  if (isUser(white) === isUser(black)) return;
  const color = isUser(white) ? 'w' : 'b';
  reading.userName = remoteGame[color === 'w' ? 'white' : 'black'].username;
  Object.assign(game, describeRemoteGame(remoteGame, game));
  if (library.wasRemoved(game)) return;
  const added = library.add(game, { color, src: 'cc', pace: remoteGame.time_class });
  if (added) reading.added.push(added);
}

function parseOrNull(pgn) {
  try {
    return parsePgn(pgn);
  } catch (error) {
    if (error instanceof PgnError) return null;
    throw error;
  }
}

/** Os dados da API são mais confiáveis que os do PGN. */
function describeRemoteGame({ white, black, time_control: timeControl, end_time: endTime }, parsed) {
  return {
    white: white.username,
    black: black.username,
    we: white.rating || parsed.we,
    be: black.rating || parsed.be,
    tc: timeControl || parsed.tc,
    ...localDateAndTime(new Date(endTime * 1000)),
  };
}

export const localDateAndTime = moment => ({
  date: [moment.getFullYear(), twoDigits(moment.getMonth() + 1), twoDigits(moment.getDate())].join('.'),
  time: [moment.getHours(), moment.getMinutes(), moment.getSeconds()].map(twoDigits).join(':'),
});

// ---------- concluir ----------

function finishImport({ user, pace, previous, search, reading }) {
  const { added, rejected, userName } = reading;
  if (userName) library.addPlayer(userName);
  // só avança a marca quando a busca terminou; senão a próxima recomeça de onde faltou
  if (!search.error && (search.games.length || previous)) {
    library.rememberImport({ user: userName || previous?.user || user, pace, lastGameAt: search.games[0]?.end_time ?? previous.last });
  }
  const heldBack = library.holdBackOlder(added);
  screen.notes = [
    added.length && addedNote(added.length, heldBack),
    rejected && rejectedNote(rejected),
    search.error ? errorNote(search, user) : !added.length && nothingNewNote({ previous, search, pace }),
  ].filter(Boolean);
  if (search.error && !isUserUnknown(search)) importForm.help = manualDownload(user, search.lastMonth);
  library.save();
  const isReading = screen.view === View.TRAINING || screen.view === View.REPORT;
  if (isReading) startAnalysis();
  else identifyPlayer();
}

const addedNote = (count, heldBack) => `${pluralize(count, 'partida nova', 'partidas novas')} do Chess.com.${heldBack ? ` As ${ANALYSIS_BATCH} mais recentes entram na análise agora; as outras ${heldBack} ficam guardadas.` : ''}`;

const rejectedNote = count => `${pluralize(count, 'partida ficou', 'partidas ficaram')} de fora por ${count === 1 ? 'ser muito curta ou começar' : 'serem muito curtas ou começarem'} de outra posição.`;

const isUserUnknown = ({ error, hasFoundUser }) => error.status === 404 && !hasFoundUser;

function errorNote(search, user) {
  if (isUserUnknown(search)) return `O Chess.com não encontrou o usuário “${user}”. Confira como ele aparece no seu perfil.`;
  return search.error.status === 429
    ? 'O Chess.com pediu para esperar um pouco antes de buscar de novo. Tente em alguns minutos.'
    : 'O Chess.com não respondeu a este site agora. Você pode tentar de novo ou baixar o arquivo do mês e enviar aqui.';
}

function nothingNewNote({ previous, search, pace }) {
  if (previous) return 'Nenhuma partida nova. As de hoje podem demorar um pouco para aparecer.';
  if (search.games.length) return 'Essas partidas já estavam na lista.';
  if (!search.seen) return 'Esse usuário ainda não tem partidas públicas.';
  return `Encontrei partidas desse usuário, mas nenhuma ${pace === ALL_PACES ? 'que dê para usar' : `no ritmo ${PACES[pace]}`}.`;
}

function manualDownload(user, lastMonth) {
  const today = new Date();
  const month = lastMonth ?? { year: String(today.getFullYear()), month: twoDigits(today.getMonth() + 1) };
  return { url: monthPgnUrl(user, month), monthName: `${month.month}/${month.year}` };
}
