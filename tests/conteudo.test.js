import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Chess } from '../src/chess/chess.js';
import { OPENING_COURSES } from '../src/data/courses.js';
import { gameFromSans } from '../src/shared/position.js';

const readJson = name => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));

test('todas as linhas dos cursos são jogáveis e têm id único', () => {
  for (const course of OPENING_COURSES) {
    const ids = course.lines.map(line => line.id);
    assert.equal(new Set(ids).size, ids.length, course.id);
    course.lines.forEach(line => assert.doesNotThrow(() => gameFromSans(line.moves.split(' ')), `${course.id}/${line.id}`));
  }
});

test('as linhas de cada exercício de tática são jogáveis', () => {
  for (const puzzle of readJson('tactics-tensao-peoes.json')) {
    const offered = new Chess(puzzle.fen);
    offered.move(puzzle.last);
    assert.ok(puzzle.lines[puzzle.cat], puzzle.id);
    Object.values(puzzle.lines).forEach(({ pv }) => {
      const game = new Chess(offered.fen());
      pv.forEach(san => game.move(san));
    });
  }
});

test('cada exercício de meio-jogo parte de uma linha existente e tem um só plano certo', () => {
  for (const exercise of readJson('middlegame.json')) {
    const course = OPENING_COURSES.find(({ id }) => id === exercise.c);
    assert.ok(course.lines.some(({ id }) => id === exercise.l), exercise.id);
    assert.equal(exercise.plans.filter(plan => plan.ok).length, 1, exercise.id);
    const game = gameFromSans(exercise.g.split(' '));
    exercise.seq.forEach(({ o: opponentMove, m: userMove }) => {
      game.move(opponentMove);
      game.move(userMove);
    });
  }
});

test('as versões dos arquivos no index.html estão em dia', () => {
  execFileSync('node', [new URL('../tools/atualizar-versoes.mjs', import.meta.url).pathname, '--conferir']);
});
