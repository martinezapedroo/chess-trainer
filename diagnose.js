// Lê PGNs e descobre, com a ajuda do Stockfish, o que custou caro em cada partida.
// Só dá nome a um erro quando ele pode ser comprovado no tabuleiro; o resto fica como "difícil de ver".
import { Chess } from './chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = 'abcdefgh';
const ART = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
const GEN = { p: 'do peão', n: 'do cavalo', b: 'do bispo', r: 'da torre', q: 'da dama', k: 'do rei' };
const opp = c => (c === 'w' ? 'b' : 'w');
const START = new Chess().fen();
export const posKey = fen => fen.split(' ').slice(0, 4).join(' ');
// chance de pontuar (0 a 100) a partir de centipeões, do ponto de vista de quem interessa
export const winP = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp))));
export const uciOf = m => m.from + m.to + (m.promotion || '');
export const plyLabel = ply => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'}`; // 1 = primeiro lance das brancas

// ---------- PGN ----------
const TAG = /^\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/;
export function splitPgn(text) {
  const out = []; let cur = [], hasMoves = false;
  for (const line of String(text).replace(/\r/g, '').split('\n')) {
    if (TAG.test(line)) { if (hasMoves) { out.push(cur.join('\n')); cur = []; hasMoves = false; } } else if (line.trim()) hasMoves = true;
    cur.push(line);
  }
  if (hasMoves) out.push(cur.join('\n'));
  return out;
}
export function parseGame(chunk) {
  const tags = {}, body = [];
  for (const line of chunk.split('\n')) { const m = TAG.exec(line); if (m) tags[m[1]] = m[2].replace(/\\(.)/g, '$1'); else body.push(line); }
  // relógio depois de cada lance, em segundos, quando o PGN traz
  const clk = [...body.join('\n').matchAll(/\[%clk\s+(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\]/g)].map(m => Math.round((+(m[1] || 0) * 3600 + +m[2] * 60 + +m[3]) * 10) / 10);
  let t = body.join('\n').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  for (let prev = ''; prev !== t;) { prev = t; t = t.replace(/\([^()]*\)/g, ' '); }
  let token = null;
  const g = new Chess(), sans = [];
  if (tags.FEN && posKey(tags.FEN) !== posKey(START)) return { error: 'começa de uma posição diferente da inicial' };
  if (tags.Variant && !/standard|chess$/i.test(tags.Variant)) return { error: 'é uma variante do xadrez' };
  for (const raw of t.replace(/\$\d+/g, ' ').replace(/\d+\s*\.+/g, ' ').split(/\s+/)) {
    if (!raw) continue;
    if (/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(raw)) { token = raw.replace(/½/g, '1/2'); break; }
    const san = raw.replace(/[!?]+$/, '').replace(/0/g, 'O');
    let mv; try { mv = g.move(/^O-O/.test(san) ? san : raw.replace(/[!?]+$/, '')); } catch (e) { mv = null; }
    if (!mv) return { error: `não entendi o lance "${raw.slice(0, 12)}" (depois de ${sans.length} lances)` };
    sans.push(mv.san);
  }
  if (sans.length < 10) return { error: 'tem menos de 5 lances de cada lado' };
  let result = token && token !== '*' ? token : tags.Result || '*';
  if (g.isCheckmate()) result = g.turn() === 'w' ? '0-1' : '1-0';
  let term = (tags.Termination || '').toLowerCase();
  [tags.White, tags.Black].forEach(n => { if (n) term = term.replace(n.toLowerCase(), ''); }); // um nome como "timex" não pode decidir o motivo
  const end = g.isCheckmate() ? 'mate' : result === '1/2-1/2' ? 'empate' : /tempo|time/.test(term) ? 'tempo' : /desist|resign|abandon/.test(term) ? 'desistencia' : '';
  const name = s => (s && s !== '?' ? s : '');
  return { white: name(tags.White), black: name(tags.Black), we: +tags.WhiteElo || 0, be: +tags.BlackElo || 0, date: /^\d{4}/.test(tags.Date || tags.UTCDate || '') ? (tags.Date || tags.UTCDate) : '', time: tags.EndTime || tags.UTCTime || '', tc: tags.TimeControl || '', result, end, sans, clk: clk.length === sans.length ? clk : null };
}
// identidade da partida: a mesma partida enviada duas vezes não entra de novo
export function gameId(g) {
  let h = 5381; for (const ch of [g.white, g.black, g.date, g.time, ...g.sans].join('|')) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36) + g.sans.length.toString(36);
}
// o nome que aparece em todas as partidas (ou null, se não der para saber)
export function commonPlayer(games) {
  if (games.length < 2) return null;
  const c = games.map(g => [g.white, g.black].filter(Boolean)).reduce((a, b) => a.filter(n => b.includes(n)));
  return c.length === 1 ? c[0] : null;
}

// ---------- tabuleiro: ataques e trocas ----------
const DIRS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
DIRS.q = DIRS.k = [...DIRS.b, ...DIRS.r];
const JUMP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const mapOf = g => { const m = {}; g.board().forEach(r => r.forEach(p => { if (p) m[p.square] = { t: p.type, c: p.color }; })); return m; };
function attacked(map, sq) { // casas atacadas pela peça que está em sq
  const p = map[sq], f = FILES.indexOf(sq[0]), r = +sq[1], out = [];
  const add = (df, dr) => { const x = f + df, y = r + dr; if (x < 0 || x > 7 || y < 1 || y > 8) return null; const s = FILES[x] + y; out.push(s); return map[s] ? null : s; };
  if (p.t === 'p') { const d = p.c === 'w' ? 1 : -1; add(1, d); add(-1, d); }
  else if (p.t === 'n') JUMP.forEach(([a, b]) => add(a, b));
  else if (p.t === 'k') DIRS.k.forEach(([a, b]) => add(a, b));
  else DIRS[p.t].forEach(([a, b]) => { for (let i = 1; i < 8 && add(a * i, b * i); i++); });
  return out;
}
const attackers = (map, sq, c) => Object.keys(map).filter(s => map[s].c === c && s !== sq && attacked(map, s).includes(sq));
// quanto o lado c ganha (em peões) capturando em sq, se os dois trocarem da melhor forma
function see(map, sq, c) {
  const tgt = map[sq]; if (!tgt) return 0;
  const a = attackers(map, sq, c).sort((x, y) => (VAL[map[x].t] || 99) - (VAL[map[y].t] || 99))[0];
  if (!a) return 0;
  const next = { ...map, [sq]: map[a] }; delete next[a];
  if (map[a].t === 'k' && attackers(next, sq, opp(c)).length) return 0;
  return Math.max(0, (tgt.t === 'k' ? 99 : VAL[tgt.t]) - see(next, sq, opp(c)));
}
const balance = (map, c) => Object.values(map).reduce((s, p) => s + (p.c === c ? 1 : -1) * VAL[p.t], 0);

// joga a linha do motor e mede o material no fim; estica enquanto ainda houver captura
function follow(fen, pv, plies, me) {
  const g = new Chess(fen), sans = [], caps = [];
  for (let i = 0; i < pv.length; i++) {
    const u = pv[i]; let m;
    if (i >= plies) { const t = new Chess(g.fen()); try { m = t.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { m = null; } if (!m || !m.captured || i > plies + 4) break; }
    try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
    sans.push(m.san); if (m.captured) caps.push({ sq: m.to, c: m.color, t: m.captured, i });
  }
  return { sans, caps, mat: balance(mapOf(g), me), g };
}
const lineSans = (fen, pv, n) => follow(fen, pv.slice(0, n), n, 'w').sans;

// que golpe é esse lance? só responde se a linha do motor realmente ganha a peça visada
function motif(fen, uci, caps) {
  const g = new Chess(fen), A = mapOf(g), from = uci.slice(0, 2), to = uci.slice(2, 4), me = g.turn(), foe = opp(me);
  g.move({ from, to, promotion: uci[4] });
  const B = mapOf(g), won = sq => caps.some(c => c.c === me && c.sq === sq && c.i > 0);
  const worth = sq => B[sq].t === 'k' || see(B, sq, me) >= 2;
  const check = g.inCheck();
  for (const s of Object.keys(B)) { // peça de trás que passou a atacar
    if (B[s].c !== me || s === to || !A[s] || !'brq'.includes(B[s].t)) continue;
    const old = attacked(A, s), t = attacked(B, s).find(x => B[x] && B[x].c === foe && !old.includes(x) && worth(x) && (B[x].t === 'k' || won(x)));
    if (t) return { k: 'descoberto', txt: `é um ataque descoberto: ao sair de ${from}, ${ART[A[from].t]} abre o caminho ${GEN[B[s].t]} até ${ART[B[t].t]} de ${t}${check && B[t].t !== 'k' ? ', e ainda dá xeque' : ''}` };
  }
  const hits = attacked(B, to).filter(x => B[x] && B[x].c === foe);
  const t2 = hits.filter(worth);
  if (t2.length > 1 && t2.some(won)) return { k: 'garfo', txt: `é um ataque duplo: ${ART[B[to].t]} ataca ${t2.slice(0, 2).map(x => `${ART[B[x].t]} de ${x}`).join(' e ')} ao mesmo tempo` };
  for (const x of hits) {
    if (B[x].t === 'k') continue;
    const no = { ...B }; delete no[x];
    for (const s of Object.keys(B)) {
      if (B[s].c !== me || !'brq'.includes(B[s].t) || !attacked(B, s).includes(x)) continue;
      const behind = attacked(no, s).find(y => !attacked(B, s).includes(y) && no[y] && no[y].c === foe);
      if (!behind || !won(x) && !won(behind)) continue;
      if (no[behind].t === 'k' || VAL[no[behind].t] > VAL[B[x].t]) return { k: 'cravada', txt: s === to ? `crava ${ART[B[x].t]} de ${x}: se ele sair, ${ART[no[behind].t]} de ${behind} fica exposto` : `ataca mais uma vez ${ART[B[x].t]} de ${x}, que está cravado na frente ${GEN[no[behind].t]}` };
      if (s === to && worth(x) && VAL[no[behind].t] >= 3) return { k: 'espeto', txt: `é um espeto: ${ART[B[x].t]} de ${x} precisa sair e deixa ${ART[no[behind].t]} de ${behind} para trás` };
    }
  }
  return null;
}
// o que foi ganho, pelo saldo de material e pelas peças que realmente caíram
const worthTxt = (n, caps, c) => {
  const has = t => caps.some(x => x.c === c && x.t === t);
  return n >= 8 && has('q') ? 'a dama' : n >= 5.5 ? 'muito material' : n >= 5 && has('r') ? 'uma torre' : n >= 3 ? 'uma peça' : 'material';
};
const backRank = g => { // mate de torre ou dama na última fileira, com o rei preso atrás dos próprios peões
  if (!g.isCheckmate()) return false;
  const map = mapOf(g), c = g.turn(), k = Object.keys(map).find(s => map[s].t === 'k' && map[s].c === c), home = c === 'w' ? '1' : '8';
  return k[1] === home && Object.keys(map).some(s => map[s].c !== c && 'rq'.includes(map[s].t) && s[1] === home && attacked(map, s).includes(k));
};

// ---------- abertura: até onde a partida seguiu os cursos do site ----------
const courseMaps = new WeakMap();
function courseMap(c) {
  if (courseMaps.has(c)) return courseMaps.get(c);
  const pos = new Map();
  c.lines.forEach(l => { const g = new Chess(); l.moves.split(' ').forEach(m => { const k = posKey(g.fen()); if (!pos.has(k)) pos.set(k, new Map()); const e = pos.get(k); if (!e.has(m)) e.set(m, l.id); g.move(m); }); });
  courseMaps.set(c, pos); return pos;
}
export function openingCheck(sans, me, courses) {
  let best = null;
  for (const c of courses.filter(x => x.color === me)) {
    const pos = courseMap(c), g = new Chess(); let common = 0, left = null, line = null;
    sans.forEach((s, i) => {
      const e = pos.get(posKey(g.fen()));
      if (e) { if (e.has(s)) { common = i + 1; left = null; line = e.get(s); } else left = { ply: i + 1, mine: g.turn() === me, want: [...e.keys()].slice(0, 2), line: [...e.values()][0] }; }
      g.move(s);
    });
    if (common >= 4 && (!best || common > best.common)) best = { c: c.id, common, left, line };
  }
  return best;
}

// ---------- análise de uma partida ----------
// evalPos(fen, { depth, multipv }) → linhas [{ cp, mate, pv }] do ponto de vista das brancas
const cpOf = (l, me) => { const v = l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp; return me === 'w' ? v : -v; };
const mateIn = (l, me) => (l.mate == null ? null : me === 'w' ? l.mate : -l.mate); // positivo: eu dou mate

export async function analyze(game, me, evalPos, { courses = [], onProgress = () => {}, stop = () => false, deep = [14, 18] } = {}) {
  const { sans } = game, n = sans.length, g = new Chess(), fens = [g.fen()], mvs = [];
  sans.forEach(s => { mvs.push(g.move(s)); fens.push(g.fen()); });
  const over = g.isGameOver();
  // as posições vão todas para a fila; quem chama decide quantos motores trabalham ao mesmo tempo
  let count = 0;
  const E = await Promise.all(fens.map(async (fen, i) => {
    if (i === n && over) return { cp: g.isCheckmate() ? (g.turn() === me ? -10000 : 10000) : 0, l: null };
    const r = await evalPos(fen, { depth: deep[0], multipv: 1 });
    onProgress(++count / (n + 1) * 0.7);
    return r && r.length ? { cp: cpOf(r[0], me), l: r[0] } : null;
  }));
  if (stop() || E.some(x => !x)) return null;
  const mine = ply => (ply % 2 === 1) === (me === 'w');
  const errs = []; let hard = 0;
  const cand = [];
  for (let p = 1; p <= n; p++) {
    if (!mine(p)) continue;
    const b = E[p - 1].cp, a = E[p].cp, mt = E[p - 1].l && mateIn(E[p - 1].l, me);
    if (b <= -400) continue;                       // a partida já estava perdida
    const quickMate = mt > 0 && mt <= 2 && !(a > 9000);
    if (a >= 500 && !quickMate) continue;          // continua ganho com folga
    if (winP(b) - winP(a) >= 9 || quickMate) cand.push(p);
  }
  count = 0;
  const found = await Promise.all(cand.map(async p => {
    const [B, A] = await Promise.all([evalPos(fens[p - 1], { depth: deep[1], multipv: 1 }), p === n && over ? null : evalPos(fens[p], { depth: deep[1], multipv: 1 })]);
    onProgress(0.7 + 0.3 * ++count / cand.length);
    return B && B.length && (A || p === n && over) ? { p, e: explain(fens[p - 1], mvs[p - 1], fens[p], B[0], A && A[0], me, E[p].cp) } : null;
  }));
  if (stop() || found.some(x => !x)) return null;
  for (const { p, e } of found) if (e) {
    e.ply = p; e.phase = phaseOf(fens[p - 1], p);
    if (e.cat === 'dificil' && e.loss >= 15 && e.phase !== 'meio') e.cat = e.phase; // abertura e final têm treino próprio
    if (e.cat === 'dificil') hard++;
    errs.push(e);
  }
  const ev = E.map(x => Math.max(-10000, Math.min(10000, Math.round(x.cp))));
  const res = game.result === '1/2-1/2' ? 'e' : game.result === '*' ? '?' : (game.result === '1-0') === (me === 'w') ? 'v' : 'd';
  const out = { ev, errs, res, facts: [] };
  // posição ganha (3 peões ou mais, por pelo menos duas vezes seguidas na minha vez) que não virou vitória
  const turns = []; for (let i = 0; i <= n; i++) if (mine(i + 1) && !(i === n && over)) turns.push(i);
  const good = turns.filter((i, k) => ev[i] >= 300 && (k && ev[turns[k - 1]] >= 300 || k + 1 < turns.length && ev[turns[k + 1]] >= 300));
  if (good.length && (res === 'd' || res === 'e')) {
    const at = good[good.length - 1], peak = Math.max(...good.map(i => ev[i]));
    out.facts.push({ cat: 'vantagem', at, peak, how: game.end === 'tempo' && ev[n] >= 200 ? 'tempo' : res === 'e' ? 'empate' : 'erro', cost: winP(peak) / 100 * (res === 'e' ? 0.5 : 1) });
  }
  if (res === 'd' && game.end === 'tempo') out.facts.push({ cat: 'tempo', at: n, ev: ev[n], cost: Math.max(0.15, winP(ev[n]) / 100) });
  // rei sem roque com as damas ainda no tabuleiro
  const castle = mvs.findIndex((m, i) => mine(i + 1) && /^O-O/.test(m.san)) + 1, lim = 28;
  if (n >= lim && !(castle && castle <= lim) && (fens[lim].split(' ')[0].match(/q/gi) || []).length === 2) out.facts.push({ cat: 'rei', at: lim, cost: 0.12 });
  out.op = openingCheck(sans, me, courses);
  out.hard = hard;
  // erros grandes do adversário que foram aproveitados
  let chances = 0, used = 0;
  for (let p = 1; p < n; p++) if (!mine(p) && winP(ev[p]) - winP(ev[p - 1]) >= 15 && ev[p] > -300) { chances++; if (winP(ev[p]) - winP(ev[p + 1]) < 7) used++; }
  out.chances = [used, chances];
  return out;
}
function phaseOf(fen, ply) {
  const m = Object.values(mapOf(new Chess(fen))), heavy = m.reduce((s, p) => s + (p.t === 'p' ? 0 : VAL[p.t]), 0);
  return heavy <= 20 || (heavy <= 26 && !m.some(p => p.t === 'q')) ? 'final' : ply <= 20 ? 'abertura' : 'meio';
}

// transforma um lance ruim em uma explicação curta e comprovada
function explain(fenB, mv, fenA, lB, lA, me, endCp) {
  const before = cpOf(lB, me), after = lA ? cpOf(lA, me) : endCp, loss = winP(before) - winP(after), u = lB.pv[0], played = uciOf(mv);
  const mB = mateIn(lB, me), mA = lA ? mateIn(lA, me) : null, quick = mB > 0 && mB <= 2 && !(mA > 0);
  if (u === played || (loss < 9 && !quick)) return null;
  const mapB = mapOf(new Chess(fenB)), mapA = mapOf(new Chess(fenA)), matB = balance(mapB, me), foe = opp(me);
  const win = follow(fenB, lB.pv, 6, me), lose = lA ? follow(fenA, lA.pv, 5, me) : null;
  const gain = win.mat - matB, drop = lose ? matB - lose.mat : 0, best = win.sans[0], reply = lose ? lose.sans[0] : null;
  const e = { san: mv.san, best, bu: u, loss: Math.round(loss), b: Math.round(before), a: Math.round(after), line: lineSans(fenB, lB.pv, 5), rep: lA ? lineSans(fenA, lA.pv, 5) : [] };
  const done = (cat, txt, sub) => Object.assign(e, { cat, txt, ...(sub ? { sub } : {}) });
  // 1. mate permitido ou perdido
  if (mA != null && mA < 0 && mA >= -4 && !(mB < 0)) {
    const last = follow(fenA, lA.pv, 2 * -mA - 1, me), br = backRank(last.g);
    return done('mate', `permitiu mate${mA === -1 ? ' imediato' : ` em ${-mA}`} com ${reply}${br ? ', na última fileira: o rei não tinha casa de fuga' : ''}.`, br ? 'fileira' : '');
  }
  if (quick) { e.loss = Math.max(e.loss, 8); return done('mate', `deixou passar um mate em ${mB}${mB === 1 ? '' : ' lances'} com ${best}.`, 'perdido'); }
  if (loss < 12) return done('dificil', '');
  const ru = lA && lA.pv[0], rTo = ru && ru.slice(2, 4), bTo = u.slice(2, 4);
  // 2. o adversário captura de graça
  const anyway = win.caps.some(c => c.c === foe && c.sq === rTo); // cairia também com o melhor lance
  if (ru && !anyway && mapA[rTo] && mapA[rTo].c === me && (drop >= 2 || drop >= 1 && loss >= 20)) {
    const next = { ...mapA, [rTo]: mapA[ru.slice(0, 2)] }; delete next[ru.slice(0, 2)];
    if (VAL[mapA[rTo].t] - see(next, rTo, me) >= 2) {
      const pc = ART[mapA[rTo].t], was = mapB[rTo] && mapB[rTo].c === me && see(mapB, rTo, foe) >= 2, g1 = `${pc} de ${rTo}`;
      const why = mv.to === rTo ? `A casa ${rTo} estava atacada.`
        : was ? `${cap(g1)} já estava ${pc.startsWith('a') ? 'atacada' : 'atacado'} antes do seu lance.`
        : attacked(mapA, ru.slice(0, 2)).includes(rTo) && !attacked(mapB, ru.slice(0, 2)).includes(rTo) ? `Ao sair de ${mv.from}, ${ART[mv.piece]} abriu o caminho até ${g1}.`
        : `${cap(ART[mv.piece])} de ${mv.from} era quem ajudava a defender ${g1}.`;
      return done('solta', `deixou ${g1} para ${reply}. ${why}`, was ? 'antes' : mv.to === rTo ? 'casa' : 'abriu');
    }
  }
  // 3. material de graça que ficou no tabuleiro
  if (mapB[bTo] && mapB[bTo].c === foe && gain >= 2 && gain + drop >= 2) {
    const next = { ...mapB, [bTo]: mapB[u.slice(0, 2)] }; delete next[u.slice(0, 2)];
    if (VAL[mapB[bTo].t] - see(next, bTo, foe) >= 2) {
      const free = !attackers(next, bTo, foe).length;
      return done('gratis', `deixou de ganhar ${ART[mapB[bTo].t]} de ${bTo} com ${best}${free ? ': ninguém defendia essa peça' : ''}.`);
    }
  }
  // 4. golpe do adversário ou golpe meu que passou
  const mine = gain >= 2 && gain + drop >= 2, his = drop >= 2;
  if (his && (!mine || drop > gain)) {
    const m = motif(fenA, ru, lose.caps);
    return done('contra', `permitiu ${reply}, que ganha ${worthTxt(drop, lose.caps, foe)}${m ? `. ${cap(m.txt)}` : ''}.`, m ? m.k : '');
  }
  if (mine) {
    const m = motif(fenB, u, win.caps);
    return done('golpe', `deixou passar ${best}, que ganhava ${worthTxt(gain, win.caps, me)}${m ? `. ${cap(m.txt)}` : ''}.`, m ? m.k : '');
  }
  return done('dificil', '');
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// Por que este lance é bom? Só diz o que dá para conferir no tabuleiro. line: lances em SAN, a começar por ele.
// Devolve frases cujo sujeito é o próprio lance ("ataca...", "protege..."); lista vazia quando não há nada concreto.
export function why(fen, line) {
  const g = new Chess(fen), me = g.turn(), foe = opp(me), A = mapOf(g), out = [], h = new Chess(fen), us = [];
  for (const s of line) { try { us.push(uciOf(h.move(s))); } catch (e) { break; } }
  const mv = g.move(line[0]), B = mapOf(g), { from, to, piece, captured } = mv, home = me === 'w' ? '1' : '8';
  if (g.isCheckmate()) return ['dá xeque-mate'];
  if (h.isCheckmate() && h.turn() === foe) out.push(`começa uma sequência que termina em mate (${line.slice(0, us.length).join(' ')})`);
  const f = follow(fen, us, us.length, me), gain = f.mat - balance(A, me);
  if (mv.promotion) out.push(`promove o peão a ${ART[mv.promotion].slice(2)}`);
  const net = captured ? VAL[captured] - see(B, to, foe) : 0, sq = mv.flags && mv.flags.includes('e') ? to[0] + from[1] : to;
  if (captured) {
    const what = `${ART[captured]} de ${sq}`, fem = ART[captured][0] === 'a' ? 'a' : 'o', last = us.length > 1 && f.caps[1] && f.caps[1].i === 1 && f.caps[1].sq === to;
    if (!attackers(B, to, foe).length) out.push(`captura ${what} de graça: ${fem === 'a' ? 'ela' : 'ele'} estava sem defesa`);
    else if (net >= (captured === 'p' ? 1 : 2)) out.push(`captura ${what} e sai ganhando material mesmo que ele recapture`);
    else out.push(last ? `troca ${captured === piece ? { p: 'peões', n: 'os cavalos', b: 'os bispos', r: 'as torres', q: 'as damas' }[piece] : `${ART[piece]} pel${ART[captured]}`} em ${to}` : `captura ${what}`);
  }
  const m = us.length > 1 ? motif(fen, us[0], f.caps) : null;
  if (m) out.push(m.txt);
  // peça minha que estava caindo e deixou de cair
  const hang = Object.keys(A).filter(s => A[s].c === me && !'pk'.includes(A[s].t) && see(A, s, foe) >= 2);
  const safe = hang.filter(s => (s === from ? see(B, to, foe) < 2 : B[s] && B[s].c === me && see(B, s, foe) < 2)).sort((a, b) => VAL[A[b].t] - VAL[A[a].t])[0];
  if (safe) { const fem = ART[A[safe].t][0] === 'a'; out.push(safe === from ? `tira ${ART[A[safe].t]} de ${safe}, onde estava atacad${fem ? 'a' : 'o'}` : `protege ${ART[A[safe].t]} de ${safe}, que estava atacad${fem ? 'a' : 'o'}`); }
  // ameaça nova: uma peça dele que passa a poder ser capturada com lucro na minha próxima vez
  if (!m) {
    const p = g.fen().split(' '); p[1] = me; p[3] = '-'; let legal = null;
    if (!g.inCheck()) try { legal = new Chess(p.join(' ')).moves({ verbose: true }); } catch (e) {}
    const hit = legal && Object.keys(B).filter(s => B[s].c === foe && !'pk'.includes(B[s].t) && see(B, s, me) >= 2 && !(A[s] && see(A, s, me) >= 2) && legal.some(x => x.to === s)).sort((a, b) => VAL[B[b].t] - VAL[B[a].t])[0];
    if (hit) out.push(`passa a ameaçar ${ART[B[hit].t]} de ${hit}`);
    if (g.inCheck() && !captured) out.push('dá xeque e obriga o adversário a responder a ele');
  }
  if (/^O-O/.test(mv.san)) out.push('leva o rei para um lugar mais seguro e traz a torre para o jogo');
  if (out.length < 2 && !captured) {
    if ('nb'.includes(piece) && from[1] === home && to[1] !== home) out.push(`põe ${ART[piece]} em jogo`);
    const pawns = c => Object.keys(B).filter(s => B[s].t === 'p' && B[s].c === c);
    if (piece === 'r' && !pawns('w').concat(pawns('b')).some(s => s[0] === to[0]) && from[0] !== to[0]) out.push(`coloca a torre na coluna ${to[0]}, que está aberta`);
    if (piece === 'p') {
      const ahead = s => (me === 'w' ? +s[1] > +to[1] : +s[1] < +to[1]) && Math.abs(s.charCodeAt(0) - to.charCodeAt(0)) <= 1;
      if (!pawns(foe).some(ahead)) out.push('avança um peão passado, que nenhum peão dele pode parar');
      else if (/^[de][45]$/.test(to)) out.push('ganha espaço no centro');
    }
  }
  if (gain >= 2 && !m && !(captured && net >= 2) && !h.isCheckmate()) out.push(`começa uma sequência que ganha ${worthTxt(gain, f.caps, me)}`);
  return out.slice(0, 3);
}
