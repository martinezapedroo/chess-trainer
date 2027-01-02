/**
 * Junta o progresso de dois aparelhos sem perder nada. Só contas: não sabe de conta, rede nem tela.
 * Cada parte é comparada com a última versão sincronizada (base): assim dá para saber quem mudou o quê.
 */

/** Partes em que o progresso é dividido na conta. */
export const Part = Object.freeze({ COURSES: 'cursos', TACTICS: 'taticas', MIDDLEGAME: 'meio', PREFERENCES: 'prefs', GAMES_META: 'meta' });

const COUNTERS = new Set(['runs', 'count', 'n', 'ok']);
const COUNTER_GROUP = 'wrong';
const LAST_IMPORT = 'cc';
const BEST_RESULT = 'best';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const allAre = (type, ...values) => values.every(value => typeof value === type);

/** Texto igual para valores iguais, qualquer que seja a ordem das chaves. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join()}]`;
  if (isObject(value)) {
    const entries = Object.keys(value).sort().filter(key => value[key] !== undefined);
    return `{${entries.map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join()}}`;
  }
  return value === undefined ? '' : JSON.stringify(value);
}

export const isSame = (a, b) => canonicalJson(a) === canonicalJson(b);

/** Impressão digital curta de um valor (cyrb53). */
export function fingerprint(value) {
  const text = canonicalJson(value);
  let low = 0xdeadbeef;
  let high = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    low = Math.imul(low ^ code, 2654435761);
    high = Math.imul(high ^ code, 1597334677);
  }
  low = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(high ^ (high >>> 13), 3266489909);
  high = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
  return (4294967296 * (2097151 & high) + (low >>> 0)).toString(36);
}

/** path: chaves percorridas até o valor, usadas para reconhecer contadores e campos especiais. */
export function mergePart(part, base, local, remote, path = []) {
  const key = path[path.length - 1];
  const isCounter = COUNTERS.has(key) || path.includes(COUNTER_GROUP);
  const addsUp = isCounter && allAre('number', base, local, remote);
  const mayAddUpInside = path.length > 0 && isObject(local) && base !== undefined;
  if (isSame(local, remote) && !addsUp && !mayAddUpInside) return local;
  if (addsUp) return Math.max(0, local + remote - base);
  if (base !== undefined && isSame(local, base)) return remote;
  if (base !== undefined && isSame(remote, base)) return local;
  // apagado em um, mudado no outro: fica o que mudou
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  if (Array.isArray(local) && Array.isArray(remote)) return mergeSets(base, local, remote);
  if (isObject(local) && isObject(remote)) return mergeObjects(part, base, local, remote, path);
  return mergeValues(part, base, local, remote, { key, isCounter });
}

/** Soma os itens novos e respeita os retirados. */
function mergeSets(base, local, remote) {
  const [inBase, inLocal, inRemote] = [Array.isArray(base) ? base : [], local, remote].map(items => new Set(items.map(canonicalJson)));
  return [...local, ...remote.filter(item => !inLocal.has(canonicalJson(item)))].filter(item => {
    const text = canonicalJson(item);
    return !inBase.has(text) || (inLocal.has(text) && inRemote.has(text));
  });
}

function mergeObjects(part, base, local, remote, path) {
  if (allAre('boolean', local.ok, remote.ok)) return mergeExerciseResults(part, local, remote);
  if (path[path.length - 1] === LAST_IMPORT) return mergeLastImports(local, remote);
  const merged = {};
  new Set([...Object.keys(remote), ...Object.keys(local)]).forEach(key => {
    const baseValue = base === undefined ? undefined : base?.[key];
    const value = mergePart(part, baseValue, local[key], remote[key], [...path, key]);
    if (value !== undefined) merged[key] = value;
  });
  return merged;
}

/** Exercício feito nos dois aparelhos: nos treinos, um erro em qualquer um deles mantém o exercício na fila. */
function mergeExerciseResults(part, local, remote) {
  return part === Part.GAMES_META
    ? { ok: local.ok || remote.ok, first: Boolean(local.first || remote.first) }
    : { ok: local.ok && remote.ok, at: Math.max(local.at || 0, remote.at || 0) };
}

/** A próxima busca recomeça da marca mais antiga, para não pular partidas. */
function mergeLastImports(local, remote) {
  if (local.user === remote.user && local.pace === remote.pace) {
    return { ...local, last: Math.min(local.last, remote.last), at: Math.max(local.at || 0, remote.at || 0) };
  }
  return (local.at || 0) >= (remote.at || 0) ? local : remote;
}

function mergeValues(part, base, local, remote, { key, isCounter }) {
  if (part === Part.COURSES) {
    if (allAre('boolean', local, remote)) return local || remote;
    if (key === BEST_RESULT) return fewestMistakes(local, remote);
  }
  if (isCounter && allAre('number', local, remote)) return Math.max(local, remote);
  return base === undefined && part === Part.PREFERENCES ? remote : local;
}

function fewestMistakes(local, remote) {
  if (local == null) return remote;
  return remote == null ? local : Math.min(local, remote);
}

/**
 * Partidas por id. Uma que falta de um lado só é tratada como apagada se houver registro disso:
 * removedIds são as apagadas uma a uma; wipedLocally e wipedRemotely, o "apagar todas" de cada lado.
 * baseFingerprints: { id: impressão digital na última sincronização }
 */
export function mergeGames(baseFingerprints, local, remote, { removedIds = new Set(), wipedLocally = false, wipedRemotely = false } = {}) {
  const merged = {};
  new Set([...Object.keys(remote), ...Object.keys(local)]).forEach(id => {
    if (removedIds.has(id)) return;
    const wasSynced = id in baseFingerprints;
    const game = mergeGame(baseFingerprints[id], local[id], remote[id]);
    const wasWipedHere = !local[id] && wipedLocally && wasSynced;
    const wasWipedThere = !remote[id] && wipedRemotely && baseFingerprints[id] === fingerprint(local[id]);
    if (!wasWipedHere && !wasWipedThere) merged[id] = game;
  });
  return merged;
}

function mergeGame(baseFingerprint, local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const localFingerprint = fingerprint(local);
  const remoteFingerprint = fingerprint(remote);
  if (localFingerprint === remoteFingerprint || remoteFingerprint === baseFingerprint) return local;
  return localFingerprint === baseFingerprint ? remote : combineGames(local, remote);
}

/** Mudou dos dois lados: vale a versão analisada, completada com o que só a outra tem. */
function combineGames(local, remote) {
  const [main, other] = remote.r && !local.r ? [remote, local] : [local, remote];
  const combined = { ...other, ...main, r: main.r || other.r || null, color: main.color || other.color || null };
  if (combined.r) delete combined.lite;
  return combined;
}
