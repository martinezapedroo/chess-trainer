import './browser-stub.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ending, FactCategory, MistakeCategory, Phase } from '../src/games/categories.js';
import { buildOverview } from '../src/games/overview/overview-data.js';
import { NO_FOCUS, matchesFocus, openingOptions, weakestFirstMove } from '../src/games/statistics/focus.js';
import { Cause, lossCauses } from '../src/games/statistics/loss-causes.js';
import { isFairSample } from '../src/games/statistics/results.js';

const SANS = Array.from({ length: 30 }, () => 'e4');
const BLUNDER = { ply: 24, san: 'Nd5', cat: MistakeCategory.HANGING_PIECE, phase: Phase.MIDDLEGAME, loss: 40, b: 0, a: -500 };

/** Derrota de pretas, parelha até o lance pedido. */
function lostGame({ end = Ending.RESIGNATION, lostFrom = 24, finalEvaluation = -500, errs = [], facts = [], ...extra } = {}) {
  const ev = Array.from({ length: 31 }, (_, ply) => (ply >= lostFrom ? finalEvaluation : 0));
  return { id: 'x', color: 'b', result: '1-0', end, sans: SANS, tc: '600', o: { fam: 'Defesa Petrov' }, r: { ev, errs, facts }, ...extra };
}

const causeOf = game => lossCauses([game]).causes[0].cause;

test('perder no tempo sem estar perdido é culpa do relógio', () => {
  assert.equal(causeOf(lostGame({ end: Ending.TIME, finalEvaluation: 300 })), Cause.CLOCK);
  assert.notEqual(causeOf(lostGame({ end: Ending.TIME, finalEvaluation: -500, errs: [BLUNDER] })), Cause.CLOCK);
});

test('quem esteve ganhando perdeu a vantagem, qualquer que seja o lance que virou', () => {
  const facts = [{ cat: FactCategory.MISSED_WIN, at: 21, peak: 450 }];
  const [moment] = lossCauses([lostGame({ errs: [BLUNDER], facts })]).cases;
  assert.deepEqual([moment.cause, moment.ply], [Cause.MISSED_WIN, 24]);
});

test('a causa vem do primeiro erro depois do qual a partida não voltou', () => {
  const earlier = { ...BLUNDER, ply: 12, cat: MistakeCategory.TACTIC_MISSED };
  const [moment] = lossCauses([lostGame({ errs: [earlier, BLUNDER] })]).cases;
  assert.deepEqual([moment.cause, moment.mistake.ply], [Cause.THREAT, 24]);
});

test('sem um lance que explique, separa abertura ruim de posição que piorou', () => {
  assert.equal(causeOf(lostGame({ lostFrom: 15 })), Cause.OPENING);
  assert.equal(causeOf(lostGame({ lostFrom: 26 })), Cause.POSITION);
});

test('cada partida conta uma vez, e as sem análise ficam pendentes', () => {
  const games = [lostGame({ errs: [BLUNDER] }), lostGame({ lostFrom: 15 }), lostGame({ r: null }), lostGame({ result: '0-1' })];
  const { lossCount, pending, cases, causes } = lossCauses(games);
  assert.deepEqual([lossCount, pending.length, cases.length], [3, 1, 2]);
  assert.equal(causes.reduce((sum, { cases: { length } }) => sum + length, 0), 2);
});

test('empate só conta quando havia posição ganha', () => {
  const draw = { result: '1/2-1/2', end: Ending.DRAW, sans: ['e4', 'e5'] };
  assert.equal(lossCauses([lostGame(draw)]).cases.length, 0);
  assert.equal(lossCauses([lostGame({ ...draw, facts: [{ cat: FactCategory.MISSED_WIN, at: 20, peak: 400 }] })]).cases.length, 1);
});

test('filtra por cor, primeiro lance e abertura', () => {
  const game = lostGame();
  assert.ok(matchesFocus(game, NO_FOCUS));
  assert.ok(matchesFocus(game, { color: 'b', opening: 'lance:e4' }));
  assert.ok(matchesFocus(game, { color: '', opening: 'nome:Defesa Petrov' }));
  assert.ok(!matchesFocus(game, { color: 'w', opening: '' }));
  assert.deepEqual(openingOptions([game], { color: 'b' }).firstMoves, [{ key: 'lance:e4', name: 'e4', count: 1 }]);
});

test('aponta o primeiro lance em que o resultado cai, comparando com as outras partidas da cor', () => {
  const against = (san, result) => lostGame({ sans: [san], result });
  const games = [...Array(8).fill('1-0').map(result => against('d4', result)), ...Array(8).fill('0-1').map(result => against('e4', result))];
  const { firstMove, results, others } = weakestFirstMove(games);
  assert.deepEqual([firstMove, results.score, others.score], ['d4', 0, 100]);
  assert.equal(weakestFirstMove(games.slice(1)), null);
});

test('amostra só com derrotas analisadas não serve para médias', () => {
  const win = lostGame({ result: '0-1', r: null });
  assert.equal(isFairSample([lostGame(), win]), false);
  assert.equal(isFairSample([lostGame(), lostGame({ result: '0-1' })]), true);
});

test('o filtro vale para o relatório inteiro e some quando não há partidas assim', () => {
  const games = [lostGame({ date: '2026.12.01' }), lostGame({ color: 'w', date: '2026.12.01' })];
  const library = { isTrained: () => false, isTopicPractised: () => false };
  const build = focus => buildOverview({ games, filter: {}, focus, library });
  assert.equal(build({ color: 'b', opening: '' }).games.length, 1);
  assert.equal(build({ color: 'b', opening: '' }).results.all.total, 2);
  assert.equal(build({ color: '', opening: 'lance:c4' }).games.length, 2);
});
