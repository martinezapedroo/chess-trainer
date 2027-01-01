// Números do relatório geral: só contas, sem tela e sem motor.
// Aberturas, resultados, rating e relógio usam todas as partidas; erros usam só as já analisadas.
export const MIN_OPEN = 4;   // com menos partidas que isso, não dá para julgar uma abertura
export const resOf = g => (g.result === '*' ? '?' : g.result === '1/2-1/2' ? 'e' : (g.result === '1-0') === (g.color === 'w') ? 'v' : 'd');
export const isBot = g => /^Bot \(/.test(g.color === 'w' ? g.black : g.white);
export const baseInc = tc => { const m = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(tc || ''); return m ? [+m[1], +(m[2] || 0)] : null; };
export function paceOf(g) {
  if (isBot(g)) return 'bot';
  if (g.pace) return g.pace;
  const b = baseInc(g.tc); if (!b) return 'outro';
  const t = b[0] + 40 * b[1]; return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid';
}
const pts = { v: 1, e: 0.5, d: 0 };
export function tally(games) {
  const t = { n: 0, v: 0, e: 0, d: 0, pct: 0 };
  games.forEach(g => { const r = resOf(g); if (r in pts) { t[r]++; t.n++; } });
  t.pct = t.n ? (t.v + t.e / 2) / t.n * 100 : 0;
  return t;
}
const group = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); if (k == null) return; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; };
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

export function openings(games, color) {
  const mine = games.filter(g => g.color === color && g.o), all = tally(mine);
  return [...group(mine, g => g.o.fam)].map(([fam, l]) => {
    const t = tally(l), c = [...group(l, g => g.o.c)].sort((a, b) => b[1].length - a[1].length)[0];
    // avaliação depois do lance 10, nas partidas já analisadas (limitada para uma partida só não dominar)
    const ev = l.filter(g => g.r && g.r.ev.length > 20).map(g => Math.max(-500, Math.min(500, g.r.ev[20])));
    return {
      fam, color, games: l, t, course: c ? c[0] : null, ev: ev.length >= 2 ? mean(ev) : null,
      left: l.filter(g => g.o.left).length, known: l.filter(g => g.o.c).length, // saiu da linha do curso antes do adversário
      vars: [...group(l, g => g.o.varr || null)].map(([v, x]) => [v, x.length]).sort((a, b) => b[1] - a[1]),
      lost: t.n * Math.max(0, all.pct - t.pct) / 100, // pontos abaixo da própria média
    };
  }).sort((a, b) => b.games.length - a.games.length || b.lost - a.lost);
}
// precisa de treino: aparece o bastante e rende bem menos que a média do próprio jogador, ou já sai pior do lance 10
export function weakOpenings(games) {
  const all = tally(games);
  return ['w', 'b'].flatMap(c => openings(games, c)).filter(o => o.fam !== 'Outras' && o.t.n >= MIN_OPEN && (o.t.pct <= all.pct - 12 || o.ev != null && o.ev <= -80 && o.t.pct < all.pct))
    .sort((a, b) => b.lost - a.lost);
}

export function clock(games) {
  const l = games.filter(g => g.clk && baseInc(g.tc)); const out = { n: l.length, per: [[], [], []], left: [], his: [], fast: 0, low: 0, errs: 0, quick: 0, moves: 0 };
  const res = games.filter(g => resOf(g) in pts), lost = res.filter(g => resOf(g) === 'd');
  out.lost = lost.length; out.onTime = lost.filter(g => g.end === 'tempo').length; out.wonOnTime = res.filter(g => resOf(g) === 'v' && g.end === 'tempo').length;
  l.forEach(g => {
    const [base, inc] = baseInc(g.tc), first = g.color === 'w' ? 0 : 1, spent = {};
    for (let i = first; i < g.sans.length; i += 2) {
      const s = Math.max(0, (i >= 2 ? g.clk[i - 2] : base) - g.clk[i] + inc), mv = (i >> 1) + 1; spent[i + 1] = s;
      if (mv > 1) { out.per[mv <= 10 ? 0 : mv <= 25 ? 1 : 2].push(s); out.moves++; if (s <= 3) out.quick++; }
    }
    if (g.sans.length >= 40) { out.left.push(g.clk[38 + first] / base); out.his.push(g.clk[39 - first] / base); } // depois do lance 20
    if (g.r) g.r.errs.filter(e => e.cat !== 'dificil').forEach(e => { out.errs++; if (spent[e.ply] <= 3) out.fast++; if (g.clk[e.ply - 1] < base * 0.1) out.low++; });
  });
  out.per = out.per.map(mean); out.left = { n: out.left.length, me: mean(out.left), his: mean(out.his) };
  return out;
}

// posições ganhas: 3 peões ou mais, na minha vez, em pelo menos dois lances seguidos
export function conversion(games) {
  const had = games.filter(g => g.r && resOf(g) in pts).filter(g => { const f = g.color === 'w' ? 0 : 1, t = g.r.ev.filter((_, i) => i % 2 === f); return t.some((x, i) => x >= 300 && t[i + 1] >= 300); });
  return { n: had.length, won: had.filter(g => resOf(g) === 'v').length };
}
export function phases(games) { // parte da posição perdida em cada fase, contando todos os lances ruins
  const s = { abertura: 0, meio: 0, final: 0 }; let n = 0;
  games.forEach(g => g.r && g.r.errs.forEach(e => { const p = e.phase || (['abertura', 'final'].includes(e.cat) ? e.cat : 'meio'); s[p] += e.loss; n++; }));
  const sum = s.abertura + s.meio + s.final; return { n, pct: sum ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v / sum * 100])) : null };
}
export function ends(games) {
  const f = r => { const l = games.filter(g => resOf(g) === r), c = { mate: 0, tempo: 0, desistencia: 0, '': 0 }; l.forEach(g => { c[g.end in c ? g.end : '']++; }); return { n: l.length, c }; };
  return { v: f('v'), d: f('d') };
}
// partidas da mais antiga para a mais nova
export function rating(games) { return games.map(g => ({ r: g.color === 'w' ? g.we : g.be, g })).filter(x => x.r > 0); }
