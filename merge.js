// Junta o progresso de dois aparelhos sem perder nada. Só contas: não sabe de conta, rede nem tela.
// Cada parte é comparada com a última versão sincronizada (base): assim dá para saber quem mudou o quê.
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const canon = x => (Array.isArray(x) ? '[' + x.map(canon).join() + ']' : isObj(x) ? '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(x[k])).join() + '}' : x === undefined ? '' : JSON.stringify(x));
export function hash(s) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const SUM = new Set(['runs', 'count', 'n', 'ok']);

// b: base, l: este aparelho, r: conta
export function merge(part, b, l, r, path = []) {
  const cl = canon(l), cr = canon(r), cb = canon(b), k = path[path.length - 1];
  const sum = typeof b === 'number' && typeof l === 'number' && typeof r === 'number' && (SUM.has(k) || path.includes('wrong'));
  if (cl === cr && !(path.length && (sum || isObj(l) && b !== undefined))) return l; // tudo igual: nada a somar
  if (sum) return Math.max(0, l + r - b);
  if (b !== undefined) { if (cl === cb) return r; if (cr === cb) return l; }
  if (l === undefined) return r; // apagado em um, mudado no outro: fica o que mudou
  if (r === undefined) return l;
  if (Array.isArray(l) && Array.isArray(r)) { // conjuntos: soma os novos e respeita os retirados
    const B = new Set((Array.isArray(b) ? b : []).map(canon)), L = new Set(l.map(canon)), R = new Set(r.map(canon));
    return [...l, ...r.filter(x => !L.has(canon(x)))].filter(x => { const c = canon(x); return !B.has(c) || L.has(c) && R.has(c); });
  }
  if (isObj(l) && isObj(r)) {
    if (typeof l.ok === 'boolean' && typeof r.ok === 'boolean') // exercício feito nos dois aparelhos
      return part === 'meta' ? { ok: l.ok || r.ok, first: !!(l.first || r.first) } : { ok: l.ok && r.ok, at: Math.max(l.at || 0, r.at || 0) };
    if (k === 'cc') return l.user === r.user && l.pace === r.pace ? { ...l, last: Math.min(l.last, r.last), at: Math.max(l.at || 0, r.at || 0) } : (l.at || 0) >= (r.at || 0) ? l : r;
    const out = {}, B = isObj(b) ? b : {};
    new Set([...Object.keys(r), ...Object.keys(l)]).forEach(x => { const v = merge(part, b === undefined ? undefined : B[x], l[x], r[x], [...path, x]); if (v !== undefined) out[x] = v; });
    return out;
  }
  if (part === 'cursos') {
    if (typeof l === 'boolean' && typeof r === 'boolean') return l || r;
    if (k === 'best') return l == null ? r : r == null ? l : Math.min(l, r);
  }
  if (typeof l === 'number' && typeof r === 'number' && (SUM.has(k) || path.includes('wrong'))) return Math.max(l, r);
  return b === undefined && part === 'prefs' ? r : l;
}

// Partidas: uma que falta de um lado só é tratada como apagada se houver registro disso
// (gone: apagadas uma a uma; wipe*: "apagar todas" feito neste aparelho ou em outro).
export function mergeGames(bh, l, r, { gone = new Set(), wipeL = false, wipeR = false } = {}) {
  const out = {};
  new Set([...Object.keys(r), ...Object.keys(l)]).forEach(id => {
    if (gone.has(id)) return;
    const a = l[id], c = r[id], h = bh[id];
    if (!a) { if (!(wipeL && h)) out[id] = c; return; }
    const ha = hash(canon(a));
    if (!c) { if (!(wipeR && h === ha)) out[id] = a; return; }
    const hc = hash(canon(c));
    if (ha === hc || hc === h) out[id] = a; else if (ha === h) out[id] = c;
    else { const [x, y] = c.r && !a.r ? [c, a] : [a, c]; out[id] = { ...y, ...x, r: x.r || y.r || null, color: x.color || y.color || null }; if (out[id].r) delete out[id].lite; }
  });
  return out;
}
