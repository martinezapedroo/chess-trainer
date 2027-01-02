import { twoDigits } from '../shared/text.js';
import { PARTS, isGameShard, mergeData, readLocalData, writeLocalData } from './local-data.js';
import { Part } from './merge.js';

const APP_ID = 'treinador-de-xadrez';
const FORMAT_VERSION = 1;

/** Baixa todo o progresso deste aparelho em um arquivo. */
export function downloadBackup() {
  const today = new Date();
  const day = [today.getFullYear(), twoDigits(today.getMonth() + 1), twoDigits(today.getDate())].join('-');
  const content = JSON.stringify({ app: APP_ID, v: FORMAT_VERSION, dados: readLocalData().data });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  link.download = `treinador-xadrez-${day}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

/** Soma o conteúdo do arquivo ao que já está aqui. Lança erro se não for uma cópia deste site. */
export async function restoreBackup(file) {
  const saved = partsOf(JSON.parse(await file.text()));
  const { data: local } = readLocalData();
  const restoredIds = PARTS.filter(isGameShard).flatMap(shard => Object.keys(saved[shard]));
  const keepRestored = meta => ({ ...meta, gone: (meta.gone || []).filter(id => !restoredIds.includes(id)) });
  local[Part.GAMES_META] = keepRestored(local[Part.GAMES_META]);
  saved[Part.GAMES_META] = keepRestored(saved[Part.GAMES_META]);
  writeLocalData(mergeData(PARTS, { base: {}, local, remote: saved }), readLocalData().data);
}

function partsOf(backup) {
  if (backup?.app !== APP_ID || !isPlainObject(backup.dados)) throw new Error('arquivo de outro programa');
  const parts = Object.fromEntries(PARTS.map(part => [part, isPlainObject(backup.dados[part]) ? backup.dados[part] : {}]));
  const games = PARTS.filter(isGameShard).flatMap(shard => Object.entries(parts[shard]));
  if (!games.every(([id, game]) => Array.isArray(game?.sans) && game.id === id)) throw new Error('partidas inválidas');
  return parts;
}

const isPlainObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
