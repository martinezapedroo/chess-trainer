import './browser-stub.js';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Chess } from '../src/chess/chess.js';
import { analyzeGame } from '../src/games/analysis/analyze-game.js';
import { explainMove } from '../src/games/analysis/explain-move.js';
import { Ending, MistakeCategory } from '../src/games/categories.js';
import { GameLibrary, mistakeKey } from '../src/games/game-library.js';
import { PgnError, parsePgn, splitPgn } from '../src/games/importing/pgn.js';
import { tally } from '../src/games/statistics/results.js';

const PGN = `[White "Ana"]
[Black "Beto"]
[Result "0-1"]

1. a3 {[%clk 0:05:00]} e5 (1... d5) 2. b3 d5 3. h3 a6 4. a4 b6 5. f3 Nc6 6. g4?? Qh4# 0-1`;

beforeEach(() => localStorage.clear());

test('lê lances, nomes, resultado e fim da partida, ignorando variantes e comentários', () => {
  const game = parsePgn(PGN);
  assert.deepEqual(game.sans, ['a3', 'e5', 'b3', 'd5', 'h3', 'a6', 'a4', 'b6', 'f3', 'Nc6', 'g4', 'Qh4#']);
  assert.deepEqual([game.white, game.black, game.result, game.end], ['Ana', 'Beto', '0-1', Ending.MATE]);
});

test('separa várias partidas do mesmo texto', () => {
  assert.equal(splitPgn(`${PGN}\n\n${PGN}`).length, 2);
});

test('PGN com lance impossível é recusado com um erro próprio', () => {
  assert.throws(() => parsePgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 d6 5. Kg3 *'), PgnError);
});

/** Motor de mentira: só enxerga o mate em 1 e as capturas de dama. */
async function evaluate(fen) {
  const game = new Chess(fen);
  if (game.isGameOver()) return [];
  const moves = game.moves({ verbose: true });
  const sign = game.turn() === 'w' ? 1 : -1;
  const mate = moves.find(move => move.san.endsWith('#'));
  if (mate) return [{ cp: null, mate: sign, pv: [mate.lan] }];
  const best = moves.find(move => move.captured === 'q') || moves[0];
  return [{ cp: best.captured === 'q' ? 900 * sign : 0, mate: null, pv: [best.lan] }];
}

test('permitir mate em 1 é apontado como erro de mate', async () => {
  const report = await analyzeGame(parsePgn(PGN), 'w', evaluate, { courses: [] });
  assert.deepEqual(report.errs.map(({ ply, cat }) => [ply, cat]), [[11, MistakeCategory.MATE]]);
});

test('explica o motivo de um lance de mate', () => {
  const beforeMate = new Chess();
  ['f3', 'e5', 'g4'].forEach(san => beforeMate.move(san));
  assert.match(JSON.stringify(explainMove(beforeMate.fen(), ['Qh4#'])), /mate/);
});

const createLibrary = () => new GameLibrary({ onReload() {}, onStorageFull() {} });

test('a mesma partida não entra duas vezes', () => {
  const library = createLibrary();
  assert.ok(library.add(parsePgn(PGN), { color: 'w' }));
  assert.equal(library.add(parsePgn(PGN)), null);
  assert.equal(library.games.length, 1);
});

test('partidas e treinos continuam depois de recarregar a página', () => {
  const library = createLibrary();
  const game = library.add(parsePgn(PGN), { color: 'w' });
  library.save();
  assert.equal(createLibrary().findById(game.id).color, 'w');
  assert.equal(mistakeKey(game, { ply: 3 }), `${game.id}:3`);
});

test('partida apagada fica registrada para sumir também da conta', () => {
  const library = createLibrary();
  const game = library.add(parsePgn(PGN), { color: 'w' });
  library.remove(game);
  assert.equal(library.games.length, 0);
  assert.ok(library.wasRemoved(parsePgn(PGN)));
});

test('empate vale meio ponto no aproveitamento', () => {
  const results = tally([{ result: '1-0', color: 'w' }, { result: '1/2-1/2', color: 'b' }, { result: '*', color: 'w' }]);
  assert.deepEqual([results.total, results.wins, results.draws, results.losses, results.score], [2, 1, 1, 0, 75]);
});
