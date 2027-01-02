import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Part, fingerprint, mergeGames, mergePart } from '../src/account/merge.js';

const line = changes => ({ learned: false, mastered: false, best: null, runs: 0, ...changes });
const game = (id, changes) => ({ id, sans: ['e4'], color: 'w', r: null, ...changes });
const fingerprintsOf = games => Object.fromEntries(Object.entries(games).map(([id, each]) => [id, fingerprint(each)]));
const merge = (part, base, local, remote) => mergePart(part, base, local, remote);

test('primeira junção soma os cursos dos dois aparelhos', () => {
  const merged = merge(Part.COURSES, undefined, { kg: { a: line({ learned: true }) } }, { qg: { c: line({ runs: 2 }) } });
  assert.deepEqual(merged, { kg: { a: line({ learned: true }) }, qg: { c: line({ runs: 2 }) } });
});

test('a mesma linha treinada nos dois soma os treinos e fica com o melhor resultado', () => {
  const merged = merge(Part.COURSES, { kg: { a: line({ runs: 2, best: 3 }) } },
    { kg: { a: line({ runs: 3, best: 1, learned: true }) } }, { kg: { a: line({ runs: 4, best: 0, mastered: true }) } });
  assert.deepEqual(merged.kg.a, line({ runs: 5, best: 0, learned: true, mastered: true }));
});

test('curso zerado em um aparelho continua zerado', () => {
  const base = { kg: { a: line({ runs: 1 }) }, qg: { x: line() } };
  assert.deepEqual(merge(Part.COURSES, base, { qg: { x: line() } }, base), { qg: { x: line() } });
});

test('exercício errado em um dos aparelhos volta para a fila', () => {
  const merged = merge(Part.TACTICS, undefined, { t: { done: { x: { ok: true, at: 1 } } } }, { t: { done: { x: { ok: false, at: 2 } } } });
  assert.deepEqual(merged.t.done.x, { ok: false, at: 2 });
});

test('em aparelho novo valem as preferências da conta', () => {
  assert.deepEqual(merge(Part.PREFERENCES, undefined, { a: '1', b: '0' }, { a: '0' }), { a: '0', b: '0' });
});

test('partida só some dos dois lados quando alguém a apagou', () => {
  const games = { a: game('a'), b: game('b') };
  const base = fingerprintsOf(games);
  const onlyA = { a: games.a };
  assert.deepEqual(mergeGames(base, onlyA, games), games);
  assert.deepEqual(mergeGames(base, onlyA, games, { removedIds: new Set(['b']) }), onlyA);
});

test('apagar todas não leva junto a partida que chegou depois em outro aparelho', () => {
  const synced = { a: game('a') };
  const added = game('c');
  const merged = mergeGames(fingerprintsOf(synced), {}, { ...synced, c: added }, { wipedLocally: true });
  assert.deepEqual(merged, { c: added });
});

test('a versão analisada de uma partida vence a que ainda não foi', () => {
  const analyzed = game('a', { r: { errs: [] } });
  const merged = mergeGames({ a: 'outra' }, { a: game('a', { lite: true }) }, { a: analyzed });
  assert.deepEqual(merged.a, analyzed);
});
