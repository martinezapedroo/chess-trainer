import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const modules = readdirSync(SRC, { recursive: true }).filter(path => path.endsWith('.js'));
const sourceOf = path => readFileSync(join(SRC, path), 'utf8');
const importsOf = path => [...sourceOf(path).matchAll(/from '(\.[^']+)'/g)].map(([, target]) => relative(SRC, join(SRC, dirname(path), target)));
const areaOf = path => path.split('/')[0];

/** Quem pode depender de quem: as áreas do site não se conhecem e só conversam pelos serviços de shared/. */
const ALLOWED_DEPENDENCIES = {
  chess: [],
  data: [],
  shared: ['chess'],
  shell: ['shared'],
  board: ['chess', 'shared'],
  appearance: ['shared', 'board'],
  account: ['shared'],
  play: ['chess', 'data', 'shared', 'shell', 'board', 'appearance'],
  training: ['chess', 'data', 'shared', 'shell', 'board'],
  games: ['chess', 'data', 'shared', 'shell', 'board'],
};

test('cada área só depende das que pode', () => {
  const violations = modules.filter(path => areaOf(path) in ALLOWED_DEPENDENCIES).flatMap(path => importsOf(path)
    .filter(target => areaOf(target) !== areaOf(path) && !ALLOWED_DEPENDENCIES[areaOf(path)].includes(areaOf(target)))
    .map(target => `${path} → ${target}`));
  assert.deepEqual(violations, []);
});

test('nenhum módulo se comunica por variáveis globais', () => {
  assert.deepEqual(modules.filter(path => /window\.__/.test(sourceOf(path))), []);
});
