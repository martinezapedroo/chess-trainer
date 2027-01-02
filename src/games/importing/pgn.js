import { Chess } from '../../chess/chess.js';
import { positionKey, tryPlay } from '../../shared/position.js';
import { Ending } from '../categories.js';

const TAG_LINE = /^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/;
const CLOCK = /\[%clk\s+(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\]/g;
const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|½-½|\*)$/;
const ENDING_BY_TERMINATION = [
  [/tempo|time/, Ending.TIME],
  [/desist|resign|abandon/, Ending.RESIGNATION],
];
const MIN_PLIES = 10;
const MAX_QUOTED_TOKEN = 12;

/** PGN que o site não consegue usar; a mensagem completa a frase "A partida ficou de fora: ...". */
export class PgnError extends Error {}

/** Separa um texto com várias partidas. */
export function splitPgn(text) {
  const games = [];
  let lines = [];
  let hasMoves = false;
  const finishGame = () => {
    if (hasMoves) games.push(lines.join('\n'));
  };
  for (const line of String(text).replace(/\r/g, '').split('\n')) {
    const isTag = TAG_LINE.test(line);
    if (isTag && hasMoves) {
      finishGame();
      lines = [];
      hasMoves = false;
    }
    if (!isTag && line.trim()) hasMoves = true;
    lines.push(line);
  }
  finishGame();
  return games;
}

/**
 * Lê uma partida. Lança PgnError quando ela não serve para o relatório.
 * clk: segundos no relógio depois de cada lance, ou null se o PGN não traz.
 */
export function parsePgn(pgn) {
  const { tags, body } = splitTags(pgn);
  assertStandardStart(tags);
  const { game, sans, resultToken } = playMoves(stripComments(body));
  if (sans.length < MIN_PLIES) throw new PgnError('tem menos de 5 lances de cada lado');
  const result = resultOf(game, resultToken, tags);
  const clocks = readClocks(body);
  return {
    white: knownName(tags.White),
    black: knownName(tags.Black),
    we: Number(tags.WhiteElo) || 0,
    be: Number(tags.BlackElo) || 0,
    date: validDate(tags.Date || tags.UTCDate),
    time: tags.EndTime || tags.UTCTime || '',
    tc: tags.TimeControl || '',
    result,
    end: endingOf(game, result, tags),
    sans,
    clk: clocks.length === sans.length ? clocks : null,
  };
}

function splitTags(pgn) {
  const tags = {};
  const bodyLines = [];
  for (const line of pgn.split('\n')) {
    const match = TAG_LINE.exec(line);
    if (match) tags[match[1]] = match[2].replace(/\\(.)/g, '$1');
    else bodyLines.push(line);
  }
  return { tags, body: bodyLines.join('\n') };
}

function assertStandardStart({ FEN: fen, Variant: variant }) {
  if (fen && positionKey(fen) !== positionKey(new Chess().fen())) throw new PgnError('começa de uma posição diferente da inicial');
  if (variant && !/standard|chess$/i.test(variant)) throw new PgnError('é uma variante do xadrez');
}

const readClocks = body => [...body.matchAll(CLOCK)].map(([, hours, minutes, seconds]) =>
  Math.round((Number(hours || 0) * 3600 + Number(minutes) * 60 + Number(seconds)) * 10) / 10);

function stripComments(body) {
  let text = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  let previous;
  do { // as variantes podem ter outras dentro
    previous = text;
    text = text.replace(/\([^()]*\)/g, ' ');
  } while (text !== previous);
  return text.replace(/\$\d+/g, ' ').replace(/\d+\s*\.+/g, ' ');
}

function playMoves(text) {
  const game = new Chess();
  const sans = [];
  for (const token of text.split(/\s+/).filter(Boolean)) {
    if (RESULT_TOKEN.test(token)) return { game, sans, resultToken: token.replace(/½/g, '1/2') };
    const move = tryPlay(game, normalizeSan(token));
    if (!move) throw new PgnError(`não entendi o lance "${token.slice(0, MAX_QUOTED_TOKEN)}" (depois de ${sans.length} lances)`);
    sans.push(move.san);
  }
  return { game, sans, resultToken: null };
}

/** Tira os sinais de avaliação e aceita o roque escrito com zeros. */
function normalizeSan(token) {
  const san = token.replace(/[!?]+$/, '');
  return /^0-0/.test(san) ? san.replace(/0/g, 'O') : san;
}

const knownName = name => (name && name !== '?' ? name : '');
const validDate = date => (/^\d{4}/.test(date || '') ? date : '');

function resultOf(game, resultToken, tags) {
  if (game.isCheckmate()) return game.turn() === 'w' ? '0-1' : '1-0';
  return resultToken && resultToken !== '*' ? resultToken : tags.Result || '*';
}

function endingOf(game, result, { Termination: termination = '', White: white, Black: black }) {
  if (game.isCheckmate()) return Ending.MATE;
  if (result === '1/2-1/2') return Ending.DRAW;
  // um nome como "timex" não pode decidir o motivo
  const text = [white, black].filter(Boolean).reduce((rest, name) => rest.replace(name.toLowerCase(), ''), termination.toLowerCase());
  return ENDING_BY_TERMINATION.find(([pattern]) => pattern.test(text))?.[1] ?? Ending.UNKNOWN;
}

/** Identidade da partida: a mesma partida enviada duas vezes não entra de novo. */
export function gameIdOf({ white, black, date, time, sans }) {
  let hash = 5381;
  for (const character of [white, black, date, time, ...sans].join('|')) hash = ((hash * 33) ^ character.charCodeAt(0)) >>> 0;
  return hash.toString(36) + sans.length.toString(36);
}

/** O nome que aparece em todas as partidas, ou null se não der para saber. */
export function commonPlayer(games) {
  if (games.length < 2) return null;
  const common = games
    .map(({ white, black }) => [white, black].filter(Boolean))
    .reduce((shared, names) => shared.filter(name => names.includes(name)));
  return common.length === 1 ? common[0] : null;
}
