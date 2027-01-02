import { Chess } from './chess.js';
import { TR_COURSES } from './courses.js?v=4';
import './theme.js?v=10';
import { splitPgn, parseGame, gameId, commonPlayer, analyze, plyLabel, winP, why, posKey } from './diagnose.js?v=3';
import * as Ov from './overview.js?v=3';
// ===================== Minhas partidas: relatório, padrões e plano de estudo =====================
// Tudo fica guardado só neste navegador. A análise usa o mesmo Stockfish da aba Jogar.
{
  const BACK = '<svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>';
  const FILES = 'abcdefgh';
  const GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  const FIG = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658' };
  const PIECE = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fig = s => String(s).replace(/(^|[^A-Za-z])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g, (m, a, p) => `${a}<span class="fig">${FIG[p]}\uFE0E</span>`);
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p || s + 's'}`;
  const evalTxt = cp => Math.abs(cp) > 9000 ? (cp > 0 ? 'mate a seu favor' : 'mate contra você') : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',');

  // O que cada tipo de erro pede de treino. cats: erros (viram exercícios); fact: fatos da partida (viram prática).
  const TOPICS = {
    resposta: { cats: ['solta', 'contra'], t: 'Não ver a ameaça do adversário', o: 'Uma peça ficou sem defesa, ou o lance permitiu um golpe dele.', d: 'Antes de soltar a peça, procure os xeques, as capturas e os ataques que ele passa a ter.' },
    golpe: { cats: ['golpe', 'gratis'], t: 'Deixar passar um ganho de material', o: 'Dava para ganhar uma peça ou um peão, e você jogou outra coisa.', d: 'Na sua vez, comece pelos xeques, pelas capturas e pelas peças dele sem defesa.' },
    mate: { cats: ['mate'], t: 'Mate perdido ou permitido', o: 'Você tinha mate e não viu, ou deixou o adversário dar mate.', d: 'Com damas e torres no tabuleiro, confira os xeques dos dois lados e deixe uma casa de fuga para o seu rei.' },
    vantagem: { fact: 'vantagem', t: 'Não vencer com a posição ganha', o: 'Você tinha 3 peões ou mais de vantagem, e a partida não virou vitória.', d: 'Com vantagem, troque peças, evite complicar e responda primeiro às ameaças.' },
    tempo: { fact: 'tempo', t: 'Perder no relógio', o: 'Seu tempo acabou antes do fim da partida.', d: 'Gaste tempo nos lances com capturas e xeques e jogue rápido os simples. Partidas com acréscimo, como 10+5, ajudam a criar esse ritmo.' },
    abertura: { cats: ['abertura'], t: 'Erro na abertura', o: 'Um lance ruim até o lance 10.', d: 'Erros que apareceram antes do lance 11.' },
    final: { cats: ['final'], t: 'Erro no final', o: 'Um lance ruim com poucas peças no tabuleiro.', d: 'Erros com poucas peças no tabuleiro.' },
    rei: { fact: 'rei', t: 'Demorar para rocar', o: 'No lance 14, seu rei ainda estava sem roque.', d: 'Roque antes do lance 10, de preferência. Com as damas no tabuleiro, o rei no centro vira alvo.' },
  };
  const SUB = { cravada: 'cravada', garfo: 'ataque duplo', descoberto: 'ataque descoberto', espeto: 'espeto', fileira: 'mate na última fileira' };

  // ---------- dados (só neste navegador) ----------
  const KEY = 'xadrez-partidas-v1', RECENT = 40, BATCH = 20; // BATCH: quantas partidas entram de cada vez na análise com o motor
  let D = {};
  try { D = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { D = {}; }
  D.me = D.me || []; D.games = D.games || []; D.done = D.done || {}; D.man = D.man || {}; D.gone = D.gone || [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); document.dispatchEvent(new Event('datasaved')); return true; } catch (e) { toast('O navegador não deixou guardar as partidas: o espaço acabou.'); return false; } };
  // a conta (ou outra aba) trouxe dados novos: troca no lugar, para não soltar a partida aberta nem a análise em curso
  document.addEventListener('dataloaded', () => {
    const raw = localStorage.getItem(KEY); if (raw === JSON.stringify(D)) return;
    let n; try { n = JSON.parse(raw || '{}') || {}; } catch (e) { return; }
    const old = new Map(D.games.map(g => [g.id, g]));
    const games = (n.games || []).map(g => { const o = old.get(g.id); if (!o) return g; Object.keys({ ...o, ...g }).forEach(k => { if (JSON.stringify(o[k]) !== JSON.stringify(g[k])) { if (k in g) o[k] = g[k]; else delete o[k]; } }); return o; });
    Object.keys(D).forEach(k => delete D[k]);
    Object.assign(D, { me: [], done: {}, man: {}, gone: [] }, n, { games });
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if (document.body.classList.contains('mode-games') && !typing && !S.get && ['home', 'overview'].includes(S.view)) render();
  });
  let tTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.className = 'on'; clearTimeout(tTimer); tTimer = setTimeout(() => t.classList.remove('on'), 4500); }

  // ---------- estado ----------
  const S = {
    view: 'home',                                  // home | who | report | train
    game: null, at: 0, flipped: false,             // relatório
    queue: [], qi: 0, from: 'home', topic: null,   // treino
    state: 'idle', tries: 0, hint: 0, helped: false, sel: null, wrongSq: null, temp: null, msg: null, timer: null,
    pos: [], sans: [], base: 0, color: 'w', arrows: [],
    run: null, get: null, notes: [], text: '', more: false,
  };
  const byId = id => D.games.find(g => g.id === id);
  const when = g => (g.date || '') + ' ' + (g.time || '');
  const sorted = () => [...D.games].sort((a, b) => (when(b) > when(a) ? 1 : when(b) < when(a) ? -1 : b.n - a.n));
  const ready = () => sorted().filter(g => g.r);
  const waiting = g => !g.r && g.color && !g.lite; // lite: guardada só com lances e dados, sem análise do motor
  const rival = g => (g.color === 'w' ? g.black : g.white) || 'Adversário';
  const errKey = (g, e) => g.id + ':' + e.ply;
  const trained = (g, e) => !!(D.done[errKey(g, e)] && D.done[errKey(g, e)].ok);
  const RES = { v: ['V', 'Vitória'], d: ['D', 'Derrota'], e: ['E', 'Empate'], '?': ['–', 'Sem resultado'] };
  const HOW = { mate: 'por xeque-mate', tempo: 'por tempo', desistencia: 'por desistência' };
  const resTxt = g => RES[g.r ? g.r.res : '?'][1] + (HOW[g.end] && 'vd'.includes(g.r.res) ? ' ' + HOW[g.end] : '');
  const dateTxt = g => { const m = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(g.date || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

  // ---------- diagnóstico: junta os erros de uma ou mais partidas ----------
  function diagnose(games) {
    const out = [];
    for (const [id, t] of Object.entries(TOPICS)) {
      const errs = [], facts = [];
      games.forEach(g => {
        if (t.cats) g.r.errs.forEach(e => { if (t.cats.includes(e.cat)) errs.push({ g, e }); });
        // a vantagem perdida já aparece em parte nos próprios erros e no relógio: pesa metade
        else g.r.facts.forEach(f => { if (f.cat === t.fact) facts.push({ g, f, cost: f.cost * (id === 'vantagem' ? 0.5 : 1) }); });
      });
      if (!errs.length && !facts.length) continue;
      errs.sort((a, b) => b.e.loss - a.e.loss); facts.sort((a, b) => b.cost - a.cost);
      const ids = [...new Set([...errs, ...facts].map(x => x.g.id))], ok = errs.filter(x => trained(x.g, x.e)).length;
      out.push({
        id, t, errs, facts, ids, ok, cost: errs.reduce((s, x) => s + x.e.loss / 100, 0) + facts.reduce((s, x) => s + x.cost, 0),
        done: errs.length ? ok === errs.length : ids.every(i => (D.man[id] || []).includes(i)),
      });
    }
    return out.sort((a, b) => a.done - b.done || b.cost - a.cost);
  }
  const allErrs = games => games.flatMap(g => g.r.errs.filter(e => e.cat !== 'dificil').map(e => ({ g, e })));
  const moment = e => `Em <b>${fig(plyLabel(e.ply) + e.san)}</b>, você ${fig(e.txt || `deixou a posição cair de ${evalTxt(e.b)} para ${evalTxt(e.a)}. Melhor era ${e.best}.`)}${e.txt && (['solta', 'contra'].includes(e.cat) || e.cat === 'mate' && e.sub !== 'perdido') ? ` Melhor era <b>${fig(e.best)}</b>.` : ''}`;
  function factTxt({ g, f }) {
    if (f.cat === 'vantagem') return `Você chegou a ${evalTxt(f.peak)} contra ${esc(rival(g))} e ${f.how === 'empate' ? 'a partida acabou empatada' : f.how === 'tempo' ? 'perdeu no relógio, ainda com vantagem' : 'perdeu a partida'}.`;
    if (f.cat === 'tempo') return `O tempo acabou contra ${esc(rival(g))} com a posição em ${evalTxt(f.ev)}.`;
    return `Contra ${esc(rival(g))}, seu rei ainda não tinha feito o roque no lance 14, com as damas no tabuleiro.`;
  }

  // ---------- motor: os dois Stockfish da página dividem as posições ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function engines() {
    for (let i = 0; i < 120; i++) {
      const a = window.__app, l = a ? [a.engB, a.engA].filter(e => e.ready) : [];
      if (l.length && (l.length === 2 || i > 8)) return l;
      if (a && a.engA.failed && a.engB.failed) return [];
      await wait(250);
    }
    return [];
  }
  const jobs = [], busy = new Set();
  let pool = [];
  function pump() {
    for (const e of pool) {
      if (busy.has(e) || !jobs.length) continue;
      const j = jobs.shift(); busy.add(e);
      e.run({ tag: 'rep', fen: j.fen, depth: j.depth, multipv: 1 }).then(r => { busy.delete(e); j.done(r && r.lines); pump(); });
    }
  }
  const evalPos = (fen, o, first) => new Promise(done => { jobs[first ? 'unshift' : 'push']({ fen, depth: o.depth, done }); pump(); });
  function stopRun() {
    if (!S.run) return;
    S.run.stop = true; jobs.splice(0).forEach(j => j.done(null)); pool.forEach(e => e.cancel('rep')); S.run = null; render();
  }
  async function runAll() {
    if (S.run || !D.games.some(waiting)) return;
    const todo = sorted().filter(waiting), run = S.run = { i: 0, n: todo.length, p: 0, stop: false };
    render();
    pool = await engines();
    if (run.stop) return;
    if (!pool.length) { S.run = null; S.notes = ['O motor de análise não carregou neste navegador. Recarregue a página e tente de novo.']; render(); return; }
    const slow = pool[0].kind === 'asm';
    for (const g of todo) {
      const r = await analyze(g, g.color, evalPos, { courses: TR_COURSES, deep: slow ? [10, 12] : [14, 18], stop: () => run.stop, onProgress: p => { run.p = p; progress(); } });
      if (run.stop) return;
      if (r) { g.r = r; save(); }
      run.i++; run.p = 0;
      if (S.view === 'home' || S.view === 'overview') render(); else progress();
    }
    S.run = null;
    if (D.games.some(waiting) && todo.every(g => g.r)) { runAll(); return; } // chegaram partidas durante a análise
    const here = document.body.classList.contains('mode-games');
    if (todo.length === 1 && todo[0].r && here && S.view === 'home') openReport(todo[0]); else render();
    if (!here) toast(`Relatório pronto: veja em Minhas partidas.`);
  }
  function progress() {
    const r = S.run, b = $('gbar'); if (!r || !b) return;
    b.style.width = (r.i + r.p) / r.n * 100 + '%';
    $('gbart').textContent = r.n > 1 ? `Analisando a partida ${Math.min(r.i + 1, r.n)} de ${r.n}` : 'Analisando a partida';
  }

  // ---------- entrada de partidas ----------
  function addText(text) {
    const chunks = splitPgn(text); S.notes = [];
    if (!chunks.length) { S.notes.push('Não encontrei nenhuma partida nesse texto. Cole o PGN completo, com os lances.'); render(); return; }
    const added = []; let dup = 0;
    chunks.forEach((c, i) => {
      const g = parseGame(c);
      if (g.error) { S.notes.push(`A ${i + 1}ª partida ficou de fora: ${g.error}.`); return; }
      const n = add(g); if (n) added.push(n); else dup++;
    });
    if (dup) S.notes.push(dup === 1 ? 'Uma partida já estava na lista.' : `${dup} partidas já estavam na lista.`);
    S.text = ''; S.more = false;
    hold(added);
    if (added.length && save()) resolve(true); else render();
  }
  const same = g => [g.white, g.black, g.sans.join(' ')].join('|').toLowerCase();
  function add(g, color, more) {
    const id = gameId(g), k = same(g), old = D.games.find(x => x.id === id || same(x) === k);
    if (old) { // a mesma partida, colada antes: aproveita só os dados que faltavam
      if (g.clk && !old.clk) old.clk = g.clk;
      if (more) Object.assign(old, more);
      return null;
    }
    const n = { id, n: D.n = (D.n || 0) + 1, white: g.white, black: g.black, we: g.we, be: g.be, date: g.date, time: g.time, tc: g.tc, result: g.result, end: g.end, sans: g.sans, color: color || null, r: null, ...(g.clk ? { clk: g.clk } : {}), ...more };
    D.games.push(n); D.gone = D.gone.filter(i => i !== n.id); return n;
  }
  // só as mais recentes entram na fila do motor; as outras ficam guardadas para quando o usuário quiser
  function hold(list) { const l = new Set(list); sorted().filter(g => l.has(g)).slice(BATCH).forEach(g => { g.lite = true; }); return Math.max(0, list.length - BATCH); }
  function analyzeMore() { S.view = 'home'; sorted().filter(g => g.lite).slice(0, BATCH).forEach(g => { delete g.lite; }); S.notes = []; save(); render(); showTop(); runAll(); }

  // ---------- importar do Chess.com (API pública, só leitura) ----------
  const API = 'https://api.chess.com/pub/player/', MAX = 200, MONTHS = 24;
  const PACE = { rapid: 'Rápidas', blitz: 'Blitz', bullet: 'Bullet' };
  const DAY = 86400, two = n => String(n).padStart(2, '0');
  async function getJson(url) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch(url, { signal: c.signal, credentials: 'omit' });
      if (!r.ok) throw Object.assign(new Error('http'), { status: r.status });
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function importCc(raw, pace) {
    if (S.get) return;
    const m = /(?:chess\.com\/(?:[a-z-]+\/)?member\/)([\w-]+)/i.exec(raw), user = (m ? m[1] : raw).trim().replace(/^@/, '');
    S.help = null; S.user = user;
    if (!/^[\w-]{2,40}$/.test(user)) { S.notes = ['Digite só o seu nome de usuário do Chess.com.']; render(); return; }
    const key = user.toLowerCase(), cc = D.cc && D.cc.user.toLowerCase() === key && D.cc.pace === pace ? D.cc : null, from = cc ? cc.last - 2 * DAY : 0;
    const job = S.get = { stop: false, txt: 'Procurando suas partidas…' }; S.notes = []; render();
    const say = t => { job.txt = t; const e = $('ggett'); if (e) e.textContent = t; };
    const found = []; let months = null, month = null, cut = null, seen = 0;
    try {
      months = (await getJson(`${API}${encodeURIComponent(key)}/games/archives`)).archives || [];
      for (const url of months.slice(-MONTHS).reverse()) {
        if (job.stop) return;
        const p = /(\d{4})\/(\d\d)$/.exec(url); if (!p) continue;
        if (from && Date.UTC(+p[1], +p[2], 1) / 1000 < from) break; // mês inteiro já importado
        month = `${p[1]}/${p[2]}`; say(`Buscando ${p[2]}/${p[1]}… ${plural(found.length, 'partida')} até agora`);
        // o endereço é montado aqui: nada vindo da resposta decide para onde o site se conecta
        const l = (await getJson(`${API}${encodeURIComponent(key)}/games/${month}`)).games || [];
        for (const g of l.reverse()) { seen++; if (g.rules === 'chess' && g.pgn && g.end_time > from && (pace === 'all' ? g.time_class !== 'daily' : g.time_class === pace)) found.push(g); }
        if (found.length >= MAX) break;
      }
    } catch (e) { cut = e; }
    if (job.stop) return;
    const list = found.sort((a, b) => b.end_time - a.end_time).slice(0, MAX), added = [], bad = []; let name = null;
    for (let i = 0; i < list.length; i++) {
      if (i % 8 === 0) { say(`Lendo os lances… ${i} de ${list.length}`); await wait(0); if (job.stop) return; }
      const x = list[i], g = parseGame(x.pgn); if (g.error) { bad.push(x); continue; }
      const white = x.white.username.toLowerCase() === key, black = x.black.username.toLowerCase() === key; if (white === black) continue;
      const d = new Date(x.end_time * 1000);
      name = white ? x.white.username : x.black.username;
      Object.assign(g, { white: x.white.username, black: x.black.username, we: x.white.rating || g.we, be: x.black.rating || g.be, tc: x.time_control || g.tc, date: `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`, time: `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` });
      if (D.gone.includes(gameId(g))) continue;
      const n = add(g, white ? 'w' : 'b', { src: 'cc', pace: x.time_class }); if (n) added.push(n);
    }
    S.get = null;
    if (name && !D.me.includes(name)) D.me.push(name);
    // só avança a marca quando a busca terminou; senão a próxima recomeça de onde faltou
    if (!cut && months && (list.length || cc)) D.cc = { user: name || (cc && cc.user) || user, pace, last: list.length ? list[0].end_time : cc.last, at: Date.now() };
    const rest = hold(added), notes = S.notes = [];
    if (added.length) notes.push(`${plural(added.length, 'partida nova', 'partidas novas')} do Chess.com.${rest ? ` As ${BATCH} mais recentes entram na análise agora; as outras ${rest} ficam guardadas.` : ''}`);
    if (bad.length) notes.push(`${plural(bad.length, 'partida ficou', 'partidas ficaram')} de fora por ${bad.length === 1 ? 'ser muito curta ou começar' : 'serem muito curtas ou começarem'} de outra posição.`);
    if (cut) {
      if (cut.status === 404 && !months) notes.push(`O Chess.com não encontrou o usuário “${user}”. Confira como ele aparece no seu perfil.`);
      else {
        notes.push(cut.status === 429 ? 'O Chess.com pediu para esperar um pouco antes de buscar de novo. Tente em alguns minutos.' : 'O Chess.com não respondeu a este site agora. Você pode tentar de novo ou baixar o arquivo do mês e enviar aqui.');
        const d = new Date(); S.help = { url: `${API}${encodeURIComponent(key)}/games/${month || `${d.getFullYear()}/${two(d.getMonth() + 1)}`}/pgn`, month: month ? month.split('/').reverse().join('/') : `${two(d.getMonth() + 1)}/${d.getFullYear()}` };
      }
    } else if (!added.length) notes.push(cc ? 'Nenhuma partida nova. As de hoje podem demorar um pouco para aparecer.' : list.length ? 'Essas partidas já estavam na lista.' : seen ? `Encontrei partidas desse usuário, mas nenhuma ${pace === 'all' ? 'que dê para usar' : `no ritmo ${PACE[pace]}`}.` : 'Esse usuário ainda não tem partidas públicas.');
    save(); if (S.view !== 'train' && S.view !== 'report') resolve(false); else runAll();
  }
  function stopGet() { if (S.get) { S.get.stop = true; S.get = null; render(); } }

  // descobre de que lado o usuário jogou; só pergunta quando não dá para saber
  function resolve(auto) {
    const open = () => D.games.filter(g => !g.color);
    const apply = () => open().forEach(g => { const w = D.me.includes(g.white), b = D.me.includes(g.black); if (w !== b) g.color = w ? 'w' : 'b'; });
    apply();
    if (auto && open().length) { const c = commonPlayer(open()); if (c && !D.me.length) { D.me.push(c); S.notes.unshift(`Reconheci você como ${c}, o nome que aparece em todas as partidas.`); apply(); } }
    save();
    S.view = open().length ? 'who' : 'home';
    render(); if (S.view === 'home') showTop();
    runAll();
  }
  function fromBoard() {
    const a = window.__app.S, sans = a.line.slice(), g = new Chess(); sans.forEach(m => g.move(m));
    window.__trainer.setMode('games');
    const d = new Date(), bot = a.botMode ? `Bot (${window.__app.LEVELS[a.botMode.level].pt})` : 'Adversário', me = D.me[0] || 'Você';
    const mate = g.isCheckmate(), game = { white: a.me === 'w' ? me : bot, black: a.me === 'w' ? bot : me, we: 0, be: 0, date: `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`, time: '', tc: '', result: mate ? (g.turn() === 'w' ? '0-1' : '1-0') : g.isGameOver() ? '1/2-1/2' : '*', end: mate ? 'mate' : g.isGameOver() ? 'empate' : '', sans };
    const old = D.games.find(x => x.sans.join(' ') === sans.join(' ') && x.color === a.me);
    if (old && old.r) { openReport(old); return; }
    if (!old && add(game, a.me)) save();
    S.view = 'home'; S.notes = []; render(); showTop(); runAll();
  }

  // ---------- tabuleiro ----------
  const boardEl = $('gboard'), arrowsEl = $('garrows');
  const xy = sq => { const f = FILES.indexOf(sq[0]), r = +sq[1]; return [(S.flipped ? 7 - f : f) + 0.5, (S.flipped ? r - 1 : 8 - r) + 0.5]; };
  function arrow([from, to, color]) {
    const [x1, y1] = xy(from), [x2, y2] = xy(to), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const ex = x2 - ux * 0.42, ey = y2 - uy * 0.42;
    return `<g opacity="0.85"><line x1="${x1 + ux * 0.25}" y1="${y1 + uy * 0.25}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="0.2" stroke-linecap="round"/><polygon points="${x2 - ux * 0.08},${y2 - uy * 0.08} ${ex - uy * 0.26},${ey + ux * 0.26} ${ex + uy * 0.26},${ey - ux * 0.26}" fill="${color}"/></g>`;
  }
  const uci = m => m.from + m.to + (m.promotion || '');
  const sq2 = u => [u.slice(0, 2), u.slice(2, 4)];
  const GREEN = '#3f8f5f', RED = '#c0503f';
  function positions(sans) {
    const g = new Chess(), pos = [{ fen: g.fen(), last: null }];
    sans.forEach(s => { const m = g.move(s); pos.push({ fen: g.fen(), last: { from: m.from, to: m.to } }); });
    return pos;
  }
  const item = () => S.queue[S.qi];
  const canPlay = () => S.view === 'train' && S.state === 'play' && !S.temp;
  function renderBoard() {
    const cur = S.temp || S.pos[S.at], g = new Chess(cur ? cur.fen : undefined), last = cur && cur.last, playing = canPlay() && S.at === S.base;
    const targets = new Set(S.sel && playing ? g.moves({ square: S.sel, verbose: true }).map(m => m.to) : []);
    const hint = playing && S.hint ? sq2(item().e.bu) : null;
    boardEl.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const col = i % 8, row = i >> 3, f = S.flipped ? 7 - col : col, r = S.flipped ? row + 1 : 8 - row, sq = FILES[f] + r, d = document.createElement('div');
      d.className = 'sq ' + ((f + r) % 2 ? 'light' : 'dark');
      d.dataset.sq = sq;
      if (last && (last.from === sq || last.to === sq)) d.classList.add('last');
      if (S.sel === sq) d.classList.add('sel');
      if (S.wrongSq === sq) d.classList.add('wrong');
      if (hint && hint[0] === sq) d.classList.add('hintsq');
      const p = g.get(sq);
      if (p) { const s = document.createElement('span'); s.className = 'pc ' + (p.color === 'w' ? 'pw' : 'pb'); s.textContent = GLYPH[p.type] + '\uFE0E'; d.appendChild(s); }
      if (targets.has(sq)) { const dot = document.createElement('i'); dot.className = 'dot ' + (p ? 'cap' : ''); d.appendChild(dot); }
      if (col === 0) d.insertAdjacentHTML('beforeend', `<b class="crd rk">${r}</b>`);
      if (row === 7) d.insertAdjacentHTML('beforeend', `<b class="crd fl">${FILES[f]}</b>`);
      boardEl.appendChild(d);
    }
    let list = [];
    if (S.view === 'home') { const e = S.peek; if (e) { const m = g.move(e.san); list = [[m.from, m.to, RED], [...sq2(e.bu), GREEN]]; } }
    else if (S.view === 'report') { // antes de um erro: o lance da partida em vermelho, o melhor em verde
      const e = S.game.r.errs.find(x => x.ply === S.at + 1);
      if (e) { const m = new Chess(cur.fen).move(e.san); list = [[m.from, m.to, RED], [...sq2(e.bu), GREEN]]; }
    } else if (hint && S.hint > 1) list = [[...hint, GREEN]];
    arrowsEl.innerHTML = list.map(arrow).join('');
    $('gvolta').disabled = !canStep(-1); $('gavanca').disabled = !canStep(1);
  }
  // interação no treino (clique ou arrastar)
  let drag = null;
  boardEl.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sq');
    if (!el || !canPlay()) return;
    if (S.at !== S.base) { S.at = S.base; render(); return; } // tocar no tabuleiro volta à posição do exercício
    const sq = el.dataset.sq, p = new Chess(S.pos[S.at].fen).get(sq);
    if (S.sel && S.sel !== sq && tryMove(S.sel, sq)) return;
    if (!p || p.color !== S.color) { S.sel = null; renderBoard(); return; }
    const again = S.sel === sq;
    S.sel = sq; renderBoard();
    const pc = boardEl.querySelector(`.sq[data-sq="${sq}"] .pc`), size = el.getBoundingClientRect().width, ghost = pc.cloneNode(true);
    ghost.classList.add('ghost');
    ghost.style.cssText = `width:${size}px;height:${size}px;font-size:${getComputedStyle(pc).fontSize};opacity:0`;
    document.body.appendChild(ghost);
    drag = { from: sq, again, ghost, size, moved: false, x0: e.clientX, y0: e.clientY, pc };
    boardEl.setPointerCapture(e.pointerId);
  });
  boardEl.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) { drag.moved = true; drag.pc.classList.add('lifted'); }
    drag.ghost.style.left = (e.clientX - drag.size / 2) + 'px';
    drag.ghost.style.top = (e.clientY - drag.size / 2) + 'px';
    drag.ghost.style.opacity = drag.moved ? 1 : 0;
  });
  boardEl.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null; d.ghost.remove();
    const at = document.elementFromPoint(e.clientX, e.clientY), sqEl = at && at.closest('#gboard .sq');
    if (d.moved && sqEl && sqEl.dataset.sq !== d.from && tryMove(d.from, sqEl.dataset.sq)) return;
    if (d.again && !d.moved) S.sel = null; // segundo clique na mesma peça: tira a seleção
    renderBoard();
  });
  boardEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; renderBoard(); } });

  // ---------- treino nas próprias posições ----------
  function train(queue, from, topic) {
    if (!queue.length) return;
    S.queue = queue; S.qi = 0; S.from = from; S.topic = topic || null;
    startItem();
  }
  function startItem() {
    clearTimeout(S.timer);
    const { g, e } = item();
    Object.assign(S, { view: 'train', state: 'intro', color: g.color, flipped: g.color === 'b', sans: g.sans.slice(0, e.ply - 1), base: e.ply - 1, base0: e.ply - 1, tok: (S.tok || 0) + 1, k: 1, steps: [], first: null, stepShown: false, show: 'seq', seq: null,
      tgt: { bu: e.bu, best: e.best, b: e.b, line: e.line, mate: e.sub === 'perdido' }, tries: 0, hint: 0, helped: false, shown: false, sel: null, wrongSq: null, temp: null, msg: null });
    S.pos = positions(S.sans); S.at = Math.max(0, S.base - 1);
    render(); showBoard();
    S.timer = setTimeout(() => { S.at = S.base; S.state = 'play'; render(); }, 650);
  }
  function tryMove(from, to) {
    const g = new Chess(S.pos[S.base].fen), c = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!c.length) return false;
    const mv = c.find(m => !m.promotion || m.promotion === 'q');
    S.sel = null; S.hint = 0;
    check(mv); return true;
  }
  // o exercício é uma sequência: você joga, ele responde o melhor, e você continua (até 3 lances, ou até o mate)
  const STEPS = 3;
  const toUci = (fen, u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const toSans = (fen, pv, n) => { const g = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { try { out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch (e) { break; } } return out; };
  const toPos = (fen, m) => { const g = new Chess(fen); g.move(m); return g.fen(); };
  const score = l => { const s = S.color === 'w' ? 1 : -1; return l.mate != null ? (l.mate * s > 0 ? 9990 : -9990) : l.cp * s; };
  async function ask(fen) { if (!pool.length) pool = await engines(); const l = pool.length ? await evalPos(fen, { depth: 14 }, true) : null; return l && l.length ? l[0] : null; }
  async function check(mv) {
    const tok = S.tok, { e } = item(), tg = S.tgt, fen = S.pos[S.base].fen, g = new Chess(fen); g.move(mv.san);
    S.temp = { fen: g.fen(), last: { from: mv.from, to: mv.to } };
    if (uci(mv) === tg.bu) { solved(mv, null, tg.line); return; }
    if (S.k === 1 && mv.san === e.san) { // explica o estrago sem entregar a resposta
      const safe = ['solta', 'contra'].includes(e.cat) || e.cat === 'mate' && e.sub !== 'perdido';
      wrong(mv, `<b>${fig(mv.san)}</b> foi o lance da partida: ${safe ? `ele ${fig(e.txt)}` : `a posição foi de ${evalTxt(e.b)} para ${evalTxt(e.a)}.`}`); return;
    }
    if (g.isCheckmate()) { solved(mv, 10000, [mv.san]); return; }
    S.state = 'wait'; S.msg = { kind: 'info', html: `Conferindo <b>${fig(mv.san)}</b>…` }; render();
    const l = await ask(g.fen());
    if (S.tok !== tok || S.state !== 'wait') return;
    if (!l) {
      if (g.isGameOver()) { wrong(mv, `<b>${fig(mv.san)}</b> empata a partida.`); return; }
      wrong(mv, `Não consegui avaliar <b>${fig(mv.san)}</b>. Procure o melhor lance da posição.`, true); return;
    }
    const cp = score(l), rest = toSans(g.fen(), l.pv, 4);
    if (tg.mate ? cp > 9000 : winP(tg.b) - winP(cp) <= (S.k === 1 ? 6 : 8)) { solved(mv, cp, [mv.san, ...rest]); return; }
    const bad = why(g.fen(), rest)[0];
    wrong(mv, tg.mate && cp > 300 ? `<b>${fig(mv.san)}</b> continua ganhando, mas aqui havia mate.` : `<b>${fig(mv.san)}</b> ainda não resolve: ele responde <b>${fig(rest[0])}</b>${bad ? `, que ${fig(bad)}` : ''}. A posição fica em ${evalTxt(cp)}; o melhor lance leva a ${evalTxt(tg.b)}.`);
  }
  function wrong(mv, html, free) {
    if (!free && S.k === 1) S.tries++;
    S.state = 'wait'; S.wrongSq = mv.to; S.msg = { kind: free ? 'info' : 'bad', html: `${free ? '' : '✗ '}${html} <b>Tente de novo.</b>` };
    render();
    S.timer = setTimeout(() => { S.temp = null; S.wrongSq = null; S.state = 'play'; render(); }, 1500);
  }
  const whyTxt = w => (w.length ? w.slice(0, -1).join(', ') + (w.length > 1 ? ' e ' : '') + w[w.length - 1] + '.' : '');
  // line: o lance jogado e a continuação do motor
  async function solved(mv, cp, line) {
    const tok = S.tok, { g, e } = item(), tg = S.tgt, fen = S.pos[S.base].fen, alt = uci(mv) !== tg.bu;
    S.steps.push({ ply: S.base + 1, san: mv.san, why: why(fen, line), alt, best: tg.best, cp: cp ?? tg.b, shown: S.stepShown }); S.stepShown = false;
    if (S.k === 1) { // conta como treinado quando o primeiro lance sai sem dica; errar antes de acertar não impede
      S.first = { clean: !S.tries && !S.helped, helped: S.helped, shown: S.shown };
      const k = errKey(g, e), old = D.done[k]; D.done[k] = { ok: !S.helped || !!(old && old.ok), first: S.first.clean }; save();
    }
    S.temp = null; S.hint = 0; S.sans = S.sans.slice(0, S.base).concat(mv.san); S.pos = positions(S.sans); S.at = S.base + 1;
    const me = S.steps[S.steps.length - 1], over = () => new Chess(S.pos[S.pos.length - 1].fen).isGameOver(), said = `✓ <b>${fig(mv.san)}</b>${me.why.length ? ` ${fig(whyTxt(me.why))}` : ' deixa a posição melhor, sem golpe imediato.'}`;
    if (over() || S.k >= (tg.mate ? 5 : STEPS)) { finish(); return; }
    S.state = 'wait'; S.msg = { kind: 'ok', html: `${said} Ele está respondendo…` }; render(); showBoard();
    // resposta dele e o melhor lance seguinte
    let rep = line[1]; if (!rep) { const l = await ask(S.pos[S.at].fen); if (S.tok !== tok) return; rep = l && toSans(S.pos[S.at].fen, l.pv, 1)[0]; }
    if (!rep) { finish(); return; }
    const after = new Chess(S.pos[S.at].fen); after.move(rep);
    if (after.isGameOver()) { S.sans.push(rep); S.pos = positions(S.sans); finish(); return; }
    const [l] = await Promise.all([ask(after.fen()), wait(700)]);
    if (S.tok !== tok) return;
    if (!l || score(l) < -600) { finish(); return; } // sem motor, ou posição já perdida: não há o que treinar
    const ln = toSans(after.fen(), l.pv, 5), c = score(l);
    // não pede lances que só desfazem o anterior, nem um terceiro lance sem razão concreta
    const undo = S.steps.some(x => posKey(toPos(after.fen(), ln[0])) === posKey(S.pos[x.ply].fen));
    if (!tg.mate && (undo || S.k > 1 && !why(after.fen(), ln).length)) { finish(); return; }
    S.tgt = { bu: l.pv[0], best: ln[0], b: c, line: ln, mate: c > 9000 };
    S.sans.push(rep); S.pos = positions(S.sans); S.base = S.at = S.sans.length; S.k++; S.state = 'play';
    S.msg = { kind: 'ok', html: `${said} Ele respondeu <b>${fig(rep)}</b>. <b>${tg.mate ? 'Continue até o mate.' : 'E agora?'}</b>` };
    render(); showBoard();
  }
  function finish() { S.tok++; S.state = 'done'; S.show = 'seq'; S.seq = S.sans; S.at = Math.min(S.base0 + 1, S.pos.length - 1); S.temp = null; render(); showBoard(); }
  function reveal() { if (S.k === 1) S.helped = S.shown = true; S.stepShown = true; S.hint = 0; solved(toUci(S.pos[S.base].fen, S.tgt.bu), null, S.tgt.line); }
  // no fim: alterna entre a sequência treinada e o que acontecia depois do lance da partida
  function showLine(k) {
    const { g, e } = item(); S.show = k;
    S.sans = k === 'seq' ? S.seq : g.sans.slice(0, S.base0).concat(e.san, e.rep); S.pos = positions(S.sans); S.at = S.base0 + 1; render(); showBoard();
  }

  // ---------- painéis ----------
  const panel = $('gpanel'), status = $('gstatus'), small = matchMedia('(max-width:920px)');
  const showTop = () => { if (small.matches || scrollY > 200) scrollTo(0, 0); };
  const showBoard = () => { if (small.matches) status.parentElement.scrollIntoView(); else if (status.getBoundingClientRect().top < 0) scrollTo(0, 0); };
  const on = (sel, fn) => panel.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b); });
  const bar = (n, t, txt) => `<span class="tc-prog"><span class="tbar"><i style="width:${n / t * 100}%"></i></span>${txt}</span>`;
  const notesHtml = () => S.notes.length ? `<div class="tmsg info" role="status" style="min-height:0;margin:12px 0 0">${S.notes.map(esc).join('<br>')}</div>` : '';
  function ccHtml() {
    const u = S.user || (D.cc && D.cc.user) || '', pace = S.pace || (D.cc && D.cc.pace) || 'rapid';
    if (S.get) return `<div class="tmsg info" role="status" style="min-height:0;margin-top:12px"><span id="ggett">${esc(S.get.txt)}</span></div><div class="row"><button class="btn sm" id="ggetstop">Cancelar busca</button></div>`;
    return `<form id="gcc"><label class="gfield" for="guser">Seu usuário do Chess.com</label>
      <div class="gcc"><input id="guser" class="ginput" type="text" value="${esc(u)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="nome de usuário"><select id="gpace" class="ginput" aria-label="Ritmo">${Object.entries({ ...PACE, all: 'Todos os ritmos' }).map(([k, t]) => `<option value="${k}" ${k === pace ? 'selected' : ''}>${t}</option>`).join('')}</select><button class="btn primary" type="submit">${D.cc ? 'Buscar novas' : 'Buscar partidas'}</button></div>
      <p class="muted small" style="margin:8px 0 0">Sem senha: o site lê só as partidas públicas, até ${MAX}, e analisa as ${BATCH} mais recentes.</p></form>
      ${S.help ? `<div class="gcase"><a href="${esc(S.help.url)}" target="_blank" rel="noopener">Baixar as partidas de ${S.help.month}</a> e depois usar “Escolher arquivo .pgn”.</div>` : ''}`;
  }
  function inputHtml() {
    return `${ccHtml()}<p class="gor"><span>ou</span></p><label class="gfield" for="gtxt">Cole aqui um ou mais PGNs</label><div class="gfield" style="margin:0"><textarea id="gtxt" placeholder="[Event &quot;Live Chess&quot;] … 1. e4 e5 2. Nf3 …">${esc(S.text)}</textarea></div>
      <div class="row"><button class="btn" id="gadd">Analisar</button><button class="btn" id="gpick">Escolher arquivo .pgn</button><input type="file" id="gfile" accept=".pgn,.txt,text/plain,application/x-chess-pgn" multiple hidden></div>
      <p class="muted small" style="margin-bottom:0">No Chess.com, abra a partida, toque em Compartilhar e copie o PGN. Você pode juntar várias partidas no mesmo texto.</p>`;
  }
  function bindInput() {
    const t = $('gtxt'); if (!t) return;
    if ($('ggetstop')) $('ggetstop').onclick = stopGet;
    if ($('gcc')) {
      $('guser').oninput = () => { S.user = $('guser').value; }; $('gpace').onchange = () => { S.pace = $('gpace').value; };
      $('gcc').onsubmit = e => { e.preventDefault(); importCc($('guser').value, $('gpace').value); showTop(); };
    }
    t.oninput = () => { S.text = t.value; };
    $('gadd').onclick = () => addText(t.value);
    $('gpick').onclick = () => $('gfile').click();
    $('gfile').onchange = async e => { const l = [...e.target.files]; if (l.length) addText((await Promise.all(l.map(f => f.text()))).join('\n\n')); };
  }
  // um assunto do plano, com a prova tirada das partidas
  function topicHtml(x, i, games) {
    const many = games.length > 1, n = x.ids.length, subs = {};
    x.errs.forEach(({ e }) => { if (SUB[e.sub]) subs[SUB[e.sub]] = (subs[SUB[e.sub]] || 0) + 1; });
    const rep = many ? `<span class="tbadge ${n > 1 ? 'l' : 'n'}" style="margin:0">${n > 1 ? `Se repete: ${n} de ${games.length} partidas` : 'Aconteceu em 1 partida'}</span>` : '';
    const show = x.errs.length ? x.errs.slice(0, many ? 1 : 2).map(({ g, e }) => `<div class="gcase">${moment(e)}${many ? ` <button class="linkbtn" data-see="${errKey(g, e)}">Ver na partida</button>` : ` <button class="linkbtn" data-see="${errKey(g, e)}">Ver no tabuleiro</button>`}</div>`).join('') : `<div class="gcase">${factTxt(x.facts[0])}</div>`;
    const sub = Object.entries(subs).map(([k, v]) => `${v}× ${k}`).join(', ');
    const act = x.errs.length ? `<button class="btn ${i ? 'soft' : 'primary'}" data-train="${x.id}">${x.done ? 'Treinar de novo' : 'Treinar'}</button>`
      : x.id === 'vantagem' ? `<button class="btn ${i ? 'soft' : 'primary'}" data-adv="${x.facts[0].g.id}">Jogar essa posição contra o bot</button>` : '';
    return `<div class="gtopic"><h4><i>${i + 1}</i><span>${x.t.t}</span></h4><p>${rep}${rep && sub ? ' ' : ''}${sub ? `<span class="muted small">${sub}</span>` : ''}</p>
      <p>${x.t.d}</p>${show}
      <div class="row">${act}${x.errs.length ? '' : `<button class="btn" data-man="${x.id}">${x.done ? 'Marcar como não treinado' : 'Marcar como treinado'}</button>`}</div>
      ${x.errs.length ? bar(x.ok, x.errs.length, `${x.ok} de ${plural(x.errs.length, 'posição treinada', 'posições treinadas')}`) : ''}</div>`;
  }
  function bindTopics(list, from) {
    on('[data-train]', b => { const x = list.find(t => t.id === b.dataset.train), todo = x.errs.filter(y => !trained(y.g, y.e)); train(todo.length ? todo : x.errs, from, x.t.t); });
    on('[data-man]', b => { const x = list.find(t => t.id === b.dataset.man), cur = D.man[x.id] || []; D.man[x.id] = x.done ? cur.filter(i => !x.ids.includes(i)) : [...new Set([...cur, ...x.ids])]; save(); render(); });
    on('[data-see]', b => { const [id, ply] = b.dataset.see.split(':'); openReport(byId(id), +ply - 1); });
    on('[data-adv]', b => { const g = byId(b.dataset.adv), f = g.r.facts.find(x => x.cat === 'vantagem'); toBot(g.sans.slice(0, f.at), g.color, `sua partida contra ${rival(g)}`); });
  }
  function toBot(sans, color, name) { window.__trainer.setMode('play'); window.__app.openBotDialog({ sans, color, name }); }

  const gameRow = g => { const n = g.r ? g.r.errs.filter(e => e.cat !== 'dificil').length : 0; return `<button class="ggame" data-game="${g.id}" ${g.r || g.lite ? '' : 'disabled'}><span class="gres ${g.r ? g.r.res : ''}" title="${g.r ? RES[g.r.res][1] : ''}">${g.r ? RES[g.r.res][0] : '…'}</span><span><b>${esc(rival(g))}</b><span class="muted small">${g.r ? resTxt(g) : g.lite ? 'Toque para analisar' : S.run ? 'Na fila' : 'Análise pendente'} · de ${g.color === 'w' ? 'brancas' : 'pretas'}${dateTxt(g) ? ' · ' + dateTxt(g) : ''}</span></span><span class="muted small">${g.r ? (n ? plural(n, 'erro') : 'sem erros') : ''}</span></button>`; };
  function renderHome() {
    const games = ready(), recent = games.slice(0, RECENT), left = D.games.filter(waiting).length, lite = D.games.filter(g => g.lite).length;
    // no computador, o tabuleiro ao lado mostra o erro mais caro ainda não treinado
    const worst = allErrs(recent).filter(x => !trained(x.g, x.e)).sort((a, b) => b.e.loss - a.e.loss)[0];
    if (worst) { const { g, e } = worst; Object.assign(S, { pos: positions(g.sans.slice(0, e.ply - 1)), at: e.ply - 1, flipped: g.color === 'b', peek: e }); status.innerHTML = `Seu erro mais caro: ${fig(plyLabel(e.ply) + e.san)} contra ${esc(rival(g))}`; }
    else { Object.assign(S, { pos: [], at: 0, flipped: false, peek: null }); status.textContent = games.length ? 'Seu plano de estudo' : 'Envie partidas para receber um plano de estudo'; }
    renderBoard();
    const runHtml = S.run ? `<div style="margin:16px 0 0" role="status"><span class="tc-prog"><span class="tbar" style="max-width:none"><i id="gbar" style="width:0"></i></span></span><div class="row" style="margin-top:6px"><span class="small muted" id="gbart" style="flex:1">Preparando o motor…</span><button class="btn sm" id="gstop">Parar</button></div></div>`
      : left ? `<div class="row" style="margin-top:14px"><button class="btn primary" id="gresume">Continuar a análise (${plural(left, 'partida')})</button></div>` : '';
    if (!D.games.length) {
      panel.innerHTML = `<div class="panel"><h3>Minhas partidas</h3>
        <p>Envie partidas que você jogou. O site encontra os erros que mais custaram, mostra os que se repetem e monta exercícios com as suas próprias posições.</p>
        ${notesHtml()}${inputHtml()}
        <p class="muted small" style="margin-bottom:0">Jogou contra o bot aqui no site? No fim da partida, toque em “Ver o que treinar”.</p></div>`;
      bindInput(); return;
    }
    const list = diagnose(recent), todo = list.filter(x => !x.done), top = todo.slice(0, 3), rest = [...todo.slice(3), ...list.filter(x => x.done)];
    const all = allErrs(recent), ok = all.filter(x => trained(x.g, x.e)).length;
    const plan = !games.length ? '' : `<div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:4px"><h3 style="margin:0">O que treinar agora</h3><button class="btn sm" id="gmorein" ${S.get ? 'disabled' : ''}>${D.cc ? 'Buscar novas' : 'Enviar partidas'}</button></div>
      <p class="muted small" style="margin:0">${recent.length > 1 ? `Da que mais custou para a que menos custou nas suas ${games.length > RECENT ? `${RECENT} partidas mais recentes` : `${recent.length} partidas`}.` : 'Com mais partidas, dá para separar o que se repete do que foi só desta vez.'}</p>
      ${top.length ? top.map((x, i) => topicHtml(x, i, recent)).join('') : `<div class="tmsg ok" style="margin-top:14px">${list.length ? 'Você treinou tudo o que apareceu até aqui. Envie partidas novas para o plano continuar.' : 'Nenhum erro importante apareceu nessas partidas.'}</div>`}
      ${all.length ? `<div class="gtopic"><h4><span>Todos os seus erros em sequência</span></h4>${bar(ok, all.length, `${ok} de ${plural(all.length, 'treinado')}`)}<div class="row"><button class="btn" id="gall">${ok === all.length ? 'Repetir' : 'Treinar todos'}</button></div></div>` : ''}
      ${rest.length ? `<details style="margin-top:6px"><summary style="padding:10px 0;font-weight:600;font-size:14.5px">Outros pontos (${rest.length})</summary>${rest.map((x, i) => topicHtml(x, i + top.length, recent)).join('')}</details>` : ''}</div>`;
    const gl = sorted(), usable = D.games.filter(g => g.color).length;
    const ovHtml = usable < 2 ? '' : `<div class="panel"><div class="gfind" style="border:0;padding:0"><p><b>Relatório geral</b><br><span class="muted small">Aberturas, erros, táticas e tempo nas suas ${usable} partidas.</span></p><button class="btn soft" id="gover">Abrir</button></div></div>`;
    panel.innerHTML = `${S.run || S.notes.length || left || S.get ? `<div class="panel">${S.run ? '<h3>Analisando</h3>' : '<h3>Minhas partidas</h3>'}${S.get ? `<p class="small" role="status" id="ggettop" style="margin:6px 0 0">Buscando no Chess.com…</p>` : ''}${notesHtml()}${runHtml}</div>` : ''}${ovHtml}${plan}
      <div class="panel"><h3>Suas partidas</h3>${gl.slice(0, S.more ? undefined : 8).map(gameRow).join('')}${!S.more && gl.length > 8 ? `<div class="row"><button class="btn sm" id="gmore">Mostrar todas (${gl.length})</button></div>` : ''}
      ${lite && !S.run ? `<div class="row"><button class="btn soft" id="gmore20">Analisar mais ${Math.min(BATCH, lite)}</button><span class="muted small">${plural(lite, 'partida guardada', 'partidas guardadas')} sem análise</span></div>` : ''}
      <h4 class="sec">Enviar mais partidas</h4>${inputHtml()}
      <div class="row" style="margin-top:16px;gap:4px 18px">${D.me.length ? `<span class="muted small">Você: ${esc(D.me.join(', '))}</span><button class="linkbtn" id="gme">Não sou eu</button>` : ''}<button class="linkbtn" id="greset">Apagar todas as partidas</button></div></div>`;
    bindInput(); bindTopics(list, 'home'); progress();
    on('#gover', openOverview);
    on('#gstop', stopRun); on('#gresume', () => { S.notes = []; runAll(); });
    on('#gall', () => { const l = all.filter(x => !trained(x.g, x.e)); train((l.length ? l : all).sort((a, b) => b.e.loss - a.e.loss), 'home', 'Seus erros'); });
    on('#gmorein', () => { if (D.cc) { importCc(D.cc.user, D.cc.pace); return; } $('gtxt').scrollIntoView({ block: 'center' }); $('gtxt').focus({ preventScroll: true }); });
    on('#gmore20', analyzeMore);
    on('#gmore', () => { S.more = true; render(); });
    on('[data-game]', b => { const g = byId(b.dataset.game); if (g.r) openReport(g); else if (g.lite) { delete g.lite; S.notes = []; save(); render(); runAll(); } });
    on('#gme', () => { // troca de jogador: as partidas importadas voltam para a fila, agora pelo outro lado
      stopRun(); stopGet(); const old = D.me; D.me = []; D.cc = null; S.user = '';
      D.games.forEach(g => { if (old.includes(g.white) || old.includes(g.black)) { g.color = null; g.r = null; } });
      S.notes = []; resolve(false);
    });
    on('#greset', b => { // dois cliques em vez de confirm(), que é bloqueado em páginas incorporadas
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar partidas, relatórios e progresso'; return; }
      stopRun(); stopGet(); D.cc = null; D.gone = []; D.wiped = Date.now(); S.user = ''; S.help = null; D.games = []; D.done = {}; D.man = {}; D.me = []; S.notes = []; save(); render(); showTop();
    });
  }
  // ---------- relatório geral ----------
  async function openOverview() {
    clearTimeout(S.timer);
    Object.assign(S, { view: 'overview', state: 'idle', game: null, temp: null, sel: null, wrongSq: null, pos: [], sans: [], at: 0, flipped: false, up: null });
    status.textContent = 'Relatório geral'; render(); showTop();
  }
  function renderOverview() {
    const games = sorted().filter(g => g.color);
    if (!games.length) { leave(); return; }
    if (games.some(g => !g.o)) { // primeira vez: dá nome às aberturas, em partes, para não travar a página
      panel.innerHTML = '<div class="panel"><h3>Relatório geral</h3><p class="muted small" role="status" id="oload">Lendo as aberturas…</p></div>';
      if (S.naming) return;
      S.naming = true;
      Ov.prepare(games, (i, n) => { const e = $('oload'); if (e) e.textContent = `Lendo as aberturas… ${i} de ${n}`; }, () => false)
        .finally(() => { S.naming = false; }).then(() => { save(); if (S.view === 'overview') render(); }).catch(() => { panel.innerHTML = '<div class="panel"><p>Não consegui montar o relatório. Recarregue a página e tente de novo.</p></div>'; });
      return;
    }
    status.textContent = S.opName || 'Toque em uma abertura para vê-la aqui';
    const open = [...panel.querySelectorAll('details.gop[open]')].map(d => d.dataset.c + d.dataset.op);
    const v = Ov.view({ games, pace: D.ovPace, days: D.ovDays, topics: Object.values(TOPICS).filter(t => t.cats), diagnose, rival, esc, plural, trained, lite: S.run ? 0 : D.games.filter(g => g.lite).length });
    panel.innerHTML = v.html;
    on('#ohome', leave); on('[data-omore]', analyzeMore);
    on('[data-odays]', b => { D.ovDays = +b.dataset.odays; S.opName = ''; save(); render(); });
    on('[data-opace]', b => { D.ovPace = b.dataset.opace; S.opName = ''; save(); render(); });
    const go = l => { const t = l.filter(y => !trained(y.g, y.e)); train((t.length ? t : l).sort((a, b) => b.e.loss - a.e.loss), 'overview'); };
    on('[data-otopic]', b => go(v.topics.find(t => t.id === b.dataset.otopic).errs));
    on('[data-okind]', b => go(v.kind(b.dataset.okind)));
    on('[data-ogame]', b => openReport(byId(b.dataset.ogame), null, 'overview'));
    on('[data-ogo]', b => $(b.dataset.ogo).scrollIntoView({ behavior: 'smooth' }));
    on('[data-ocourse]', b => { const c = TR_COURSES.find(y => y.id === b.dataset.ocourse); window.__trainer.openCourse(c); });
    // a abertura escolhida aparece no tabuleiro ao lado (no celular ele não fica visível nesta tela)
    panel.querySelectorAll('details.gop').forEach(d => {
      if (open.includes(d.dataset.c + d.dataset.op)) d.open = true;
      d.addEventListener('toggle', () => {
        if (!d.open) return;
        const g = games.find(y => y.color === d.dataset.c && y.o.fam === d.dataset.op && y.o.ply); if (!g) return;
        S.pos = positions(g.sans.slice(0, g.o.ply)); S.at = S.pos.length - 1; S.flipped = g.color === 'b'; S.opName = d.dataset.op; status.textContent = S.opName; renderBoard();
      });
    });
    const c = $('orate');
    if (c) {
      const tip = c.querySelector('.tip'), n = v.rt.length - 1;
      const at = e => { const q = c.getBoundingClientRect(), i = Math.max(0, Math.min(n, Math.round((e.clientX - q.left) / q.width * n))), { r, g } = v.rt[i]; tip.hidden = false; tip.textContent = `${r}${dateTxt(g) ? ' · ' + dateTxt(g) : ''}`; tip.style.left = Math.max(14, Math.min(86, i / n * 100)) + '%'; };
      c.onpointermove = at; c.onpointerdown = at; c.onpointerleave = () => { tip.hidden = true; };
    }
  }

  function renderWho() {
    const l = D.games.filter(g => !g.color), g = l[0];
    status.textContent = 'Falta saber de que lado você jogou';
    const btn = (c, n) => `<button class="btn" data-c="${c}">${n ? esc(n) : c === 'w' ? 'Brancas' : 'Pretas'}${n ? ` <span class="muted small">(${c === 'w' ? 'brancas' : 'pretas'})</span>` : ''}</button>`;
    panel.innerHTML = `<div class="panel"><h3>Qual destes é você?</h3><p class="small">${dateTxt(g) ? `Partida de ${dateTxt(g)}, com` : 'Partida com'} ${plural(Math.ceil(g.sans.length / 2), 'lance')}. ${l.length > 1 ? `A resposta vale para as outras ${l.length - 1 === 1 ? 'partidas' : l.length - 1 + ' partidas'} em que o nome aparecer.` : 'O site vai lembrar do nome nas próximas.'}</p>
      <div class="gwho">${btn('w', g.white)}${btn('b', g.black)}</div><button class="linkbtn" id="gskip">Não joguei esta partida: tirar da lista</button>${notesHtml()}</div>`;
    on('[data-c]', b => { const n = b.dataset.c === 'w' ? g.white : g.black; g.color = b.dataset.c; if (n && g.white !== g.black && !D.me.includes(n)) D.me.push(n); resolve(false); });
    on('#gskip', () => { D.games = D.games.filter(x => x !== g); D.gone.push(g.id); resolve(false); });
  }

  // ---------- relatório de uma partida ----------
  function openReport(g, at, up) {
    clearTimeout(S.timer);
    Object.assign(S, { view: 'report', up: up || null, game: g, color: g.color, flipped: g.color === 'b', sans: g.sans, pos: positions(g.sans), state: 'idle', temp: null, sel: null, wrongSq: null });
    const first = [...g.r.errs].filter(e => e.cat !== 'dificil').sort((a, b) => b.loss - a.loss)[0];
    S.at = at != null ? at : first ? first.ply - 1 : g.sans.length;
    render(); if (at != null) showBoard(); else showTop();
  }
  function chartHtml(g) {
    const ev = g.r.ev, n = ev.length - 1, y = cp => 100 - winP(cp), pts = ev.map((v, i) => `${(i / n * 1000).toFixed(1)},${y(v).toFixed(1)}`);
    const dots = g.r.errs.filter(e => e.cat !== 'dificil').map(e => `<i style="position:absolute;left:${e.ply / n * 100}%;top:${y(ev[e.ply]) * 1.1}px;width:10px;height:10px;margin:-5px;border-radius:50%;background:#c0503f;box-shadow:0 0 0 2px var(--soft)"></i>`).join('');
    return `<div class="gchart" id="gchart" aria-hidden="true"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polygon points="0,50 ${pts.join(' ')} 1000,50" fill="#1d6b4b" opacity=".12"/><line x1="0" x2="1000" y1="50" y2="50" stroke="#c9d2ca" vector-effect="non-scaling-stroke"/><polyline points="${pts.join(' ')}" fill="none" stroke="#1d6b4b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${dots}<i id="gcur" style="position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--ink);opacity:.45"></i><span class="tip" id="gtip" hidden></span></div>
      <div class="gchart-l"><span>Linha acima do meio: você melhor</span><span style="white-space:nowrap"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#c0503f;margin-right:5px"></i>seus erros</span></div>`;
  }
  function bindChart(g) {
    const c = $('gchart'), n = g.sans.length, tip = $('gtip'), at = e => { const r = c.getBoundingClientRect(); return Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))); };
    c.onpointermove = e => { if (e.pointerType === 'touch') return; const i = at(e); tip.hidden = false; tip.textContent = `${i ? plyLabel(i) + g.sans[i - 1] : 'Início'} · ${evalTxt(g.r.ev[i])}`; tip.style.left = Math.max(12, Math.min(88, i / n * 100)) + '%'; };
    c.onpointerleave = () => { tip.hidden = true; };
    c.onclick = e => goAt(at(e));
  }
  function goAt(i) { S.at = i; renderBoard(); marks(); }
  function marks() { // posição atual no gráfico, na lista de lances e no texto de cima
    const g = S.game, n = g.sans.length, e = g.r.errs.find(x => x.ply === S.at + 1);
    status.innerHTML = e ? `Você jogou ${fig(plyLabel(e.ply) + e.san)}; melhor era ${fig(e.best)}` : S.at ? `Depois de ${fig(plyLabel(S.at) + g.sans[S.at - 1])} · ${evalTxt(g.r.ev[S.at])}` : 'Início da partida';
    if ($('gcur')) $('gcur').style.left = S.at / n * 100 + '%';
    panel.querySelectorAll('.pl-mv').forEach(b => b.classList.toggle('cur', +b.dataset.at === S.at));
  }
  function openingHtml(g) {
    const o = g.r.op; if (!o) return '';
    const c = TR_COURSES.find(x => x.id === o.c); if (!c) return '';
    const l = o.left, line = l && c.lines.find(x => x.id === l.line), lances = plural(Math.ceil(o.common / 2), 'lance');
    if (!l) return `<h4 class="sec">Abertura</h4><p class="small" style="margin:0">Você seguiu o curso ${esc(c.name)} até o fim de uma linha (${lances}).</p>`;
    return `<h4 class="sec">Abertura</h4><p class="small" style="margin:0">A partida seguiu o curso ${esc(c.name)} por ${lances}. ${l.mine ? `Em <b>${fig(plyLabel(l.ply) + g.sans[l.ply - 1])}</b> você saiu da linha; o curso joga <b>${l.want.map(fig).join(' ou ')}</b>.` : `Depois, <b>${fig(plyLabel(l.ply) + g.sans[l.ply - 1])}</b> do adversário não está no curso.`}</p>${l.mine && line ? `<div class="row"><button class="btn sm" id="gline">Estudar essa linha</button></div>` : ''}`;
  }
  function renderReport() {
    const g = S.game, r = g.r, list = diagnose([g]), main = r.errs.filter(e => e.cat !== 'dificil').sort((a, b) => b.loss - a.loss), top = list.slice(0, 3), rest = list.slice(3), good = [];
    if (!main.length) good.push('Nenhum erro importante para o seu momento.');
    if (r.chances[1]) { const [u, t] = r.chances; if (u) good.push(t === 1 ? 'Você aproveitou o erro grande do adversário.' : `Você aproveitou ${u} de ${t} erros grandes do adversário.`); }
    if (r.op && r.op.common >= 8 && !(r.op.left && r.op.left.mine)) good.push('Você conhecia a abertura: não saiu da linha do curso antes do adversário.');
    const meta = [resTxt(g), `de ${g.color === 'w' ? 'brancas' : 'pretas'}`, dateTxt(g)].filter(Boolean).join(' · ');
    panel.innerHTML = `<div class="panel"><button class="linkbtn" id="ghome">${BACK}${S.up === 'overview' ? 'Relatório geral' : 'Minhas partidas'}</button>
      <h3 style="margin-top:6px">Contra ${esc(rival(g))}</h3><p class="muted small" style="margin:0">${meta}</p>
      ${chartHtml(g)}
      ${good.length ? `<h4 class="sec">O que deu certo</h4><ul class="gfacts">${good.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${top.length ? `<h4 class="sec">${top.length > 1 ? `As ${top.length} prioridades desta partida` : 'A prioridade desta partida'}</h4>${top.map((x, i) => topicHtml(x, i, [g])).join('')}` : ''}
      ${rest.length ? `<details><summary style="padding:10px 0;font-weight:600;font-size:14.5px">Outros pontos (${rest.length})</summary>${rest.map((x, i) => topicHtml(x, i + 3, [g])).join('')}</details>` : ''}
      ${main.length > 1 ? `<div class="row" style="margin-top:14px"><button class="btn" id="gtrainall">Treinar os ${main.length} erros desta partida</button></div>` : ''}
      ${openingHtml(g)}
      ${r.hard ? `<p class="muted small" style="margin:18px 0 0">${r.hard === 1 ? 'Outro lance também perdeu' : `Outros ${r.hard} lances também perderam`} algo, mas pediam um cálculo mais longo. Por enquanto, não são prioridade.</p>` : ''}
      <details style="margin-top:8px"><summary style="padding:10px 0;font-weight:600;font-size:14.5px">Todos os lances</summary><div class="pl">${g.sans.map((s, i) => `<button class="pl-mv" data-at="${i + 1}">${i % 2 ? '' : `${i / 2 + 1}. `}${fig(s)}</button>`).join(' ')}</div></details>
      <div class="row" style="margin-top:6px"><button class="linkbtn" id="gdel">Apagar esta partida</button></div></div>`;
    bindChart(g); bindTopics(list, 'report'); marks();
    on('#ghome', leave); on('.pl-mv', b => goAt(+b.dataset.at));
    on('#gtrainall', () => { const l = main.map(e => ({ g, e })), t = l.filter(x => !trained(x.g, x.e)); train(t.length ? t : l, 'report', 'Erros desta partida'); });
    on('#gline', () => { const c = TR_COURSES.find(x => x.id === r.op.c), T = window.__trainer.T; window.__trainer.setMode('trainer'); T.course = c; T.queue = null; window.__trainer.startLine(c.lines.findIndex(x => x.id === r.op.left.line), 'learn'); });
    on('#gdel', b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar'; return; } D.games = D.games.filter(x => x !== g); D.gone.push(g.id); save(); leave(); });
  }
  function renderTrain() {
    const { g, e } = item(), n = S.queue.length, done = S.state === 'done', review = !done && S.state === 'play' && S.at !== S.base, from = S.from === 'report' ? 'Relatório' : S.from === 'overview' ? 'Relatório geral' : 'Minhas partidas';
    const head = `<div class="thead"><button class="linkbtn" id="gexit">${BACK}${from}</button><span class="tbadge n">${S.qi + 1} de ${n}</span></div>`;
    const where = `<p class="muted small" style="margin-bottom:0">Da sua partida contra ${esc(rival(g))}${dateTxt(g) ? `, em ${dateTxt(g)}` : ''}.</p>`;
    if (!done) {
      status.textContent = S.state === 'intro' ? 'O adversário vai jogar…' : review ? 'Vendo uma posição anterior' : S.state === 'wait' ? (S.wrongSq ? 'Tente outro lance' : 'Conferindo…') : `Sua vez · você joga de ${S.color === 'w' ? 'brancas' : 'pretas'}`;
      const u = S.tgt.bu, m = S.hint ? new Chess(S.pos[S.base].fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) : null;
      panel.innerHTML = `<div class="panel tsess">${head}<h3 class="tlname">${S.k === 1 ? 'Ache um lance melhor que o da partida' : 'Continue a sequência'}</h3>
        <p class="muted small" style="margin:0 0 8px">${S.tgt.mate ? 'Sequência até o mate' : `Lance ${S.k} de até ${STEPS}`}</p>
        <div class="tmsg ${S.msg ? S.msg.kind : 'info'}" role="status">${S.msg ? S.msg.html : 'Você já esteve nesta posição e ela custou caro. O que jogar agora?'}</div>
        ${m ? `<div class="tmsg learn" style="margin-top:8px">${S.hint > 1 ? `O lance é <b>${fig(m.san)}</b>.` : `Dica: jogue com <b>${PIECE[m.piece]} de ${m.from}</b>.`}</div>` : ''}
        <div class="row" style="margin-top:12px"><button class="btn sm" id="ghint" ${S.state === 'play' && !review && S.hint < 2 ? '' : 'disabled'}>${S.hint ? 'Mostrar o lance' : 'Dica'}</button><button class="btn sm" id="gsol" ${S.state === 'play' && !review ? '' : 'disabled'}>${S.k === 1 ? 'Ver a solução' : 'Ver este lance'}</button>${S.k > 1 ? `<button class="btn sm" id="gstop" ${S.state === 'play' ? '' : 'disabled'}>Parar aqui</button>` : ''}</div>${where}</div>`;
      on('#ghint', () => { S.helped = true; S.hint++; S.sel = null; render(); }); on('#gsol', reveal); on('#gstop', finish);
    } else {
      const last = S.qi === n - 1, F = S.first, seq = S.show === 'seq';
      status.innerHTML = S.at === S.base0 ? 'Posição do exercício' : S.at < S.base0 ? 'Vendo uma posição anterior' : `Depois de ${fig(plyLabel(S.at) + S.sans[S.at - 1])}`;
      const rows = S.steps.map(x => `<li><b>${fig(plyLabel(x.ply) + x.san)}</b>${x.shown ? ' <span class="tbadge n">mostrado</span>' : ''} ${x.why.length ? fig(whyTxt(x.why)) : 'Sem golpe imediato: é o lance que deixa a posição melhor, segundo o motor.'}${x.alt ? ` <span class="muted">O motor prefere ${fig(x.best)}.</span>` : ''}</li>`).join('');
      // o outro lado da comparação: o que o lance da partida permitia
      const bad = !e.txt && e.rep.length ? why(new Chess(positions(g.sans.slice(0, e.ply))[e.ply].fen).fen(), e.rep) : [];
      panel.innerHTML = `<div class="panel tsess">${head}<h3 class="tlname">${F.shown ? 'A solução' : F.helped ? 'Resolvido com dica' : F.clean ? 'Certo de primeira' : 'Você achou'}</h3>
        <div class="row">${last ? `<button class="btn primary" id="gexit2">Concluir</button>` : '<button class="btn primary" id="gnext">Próxima posição</button>'}<button class="btn" id="gagain">Repetir</button><button class="btn" id="gbot">Jogar daqui contra o bot</button></div>
        <h4 class="sec">Por que funciona</h4><ol class="gwhy">${rows}</ol>
        <h4 class="sec">E na partida</h4><p>${moment(e)}${bad.length ? ` Ele podia responder <b>${fig(e.rep[0])}</b>, que ${fig(whyTxt(bad))}` : ''}</p>
        <div class="gcmp"><div><span>Com ${fig(S.steps[0].san)}</span><b>${evalTxt(S.steps[0].cp)}</b></div><div><span>Com ${fig(e.san)}</span><b>${evalTxt(e.a)}</b></div></div>
        <div class="gwho" role="group" aria-label="Ver no tabuleiro"><button class="btn sm ${seq ? 'soft' : ''}" data-show="seq" aria-pressed="${seq}">Ver a sequência</button>${e.rep.length ? `<button class="btn sm ${seq ? '' : 'soft'}" data-show="jogo" aria-pressed="${!seq}">Ver o lance da partida</button>` : ''}</div>
        <p class="muted small">Use Avançar e Voltar para ver os lances no tabuleiro.${F.helped ? ' Como o primeiro lance teve ajuda, a posição continua na lista.' : ''}</p>${where}</div>`;
      on('[data-show]', b => showLine(b.dataset.show));
      on('#gnext', () => { S.qi++; startItem(); }); on('#gagain', startItem); on('#gexit2', leave);
      on('#gbot', () => toBot(S.seq.slice(0, S.base0 + 1), S.color, `sua partida contra ${rival(g)}`));
    }
    on('#gexit', leave);
  }
  function leave() {
    clearTimeout(S.timer); S.tok = (S.tok || 0) + 1;
    const back = S.view === 'train' && S.from === 'report' ? item().g : null;
    if (back) { openReport(back, null, S.up); return; }
    if (S.view === 'train' && S.from === 'overview' || S.view === 'report' && S.up === 'overview') { openOverview(); return; }
    Object.assign(S, { view: 'home', state: 'idle', game: null, temp: null, sel: null, wrongSq: null, pos: [], sans: [], at: 0, flipped: false, notes: [] });
    render(); showTop();
  }
  function canStep(d) {
    if (S.view === 'report') return S.at + d >= 0 && S.at + d < S.pos.length;
    return S.view === 'train' && ['play', 'done'].includes(S.state) && !S.temp && S.at + d >= 0 && S.at + d <= (S.state === 'done' ? S.pos.length - 1 : S.base);
  }
  function step(d) { if (!canStep(d)) return; S.sel = null; if (S.view === 'report') goAt(S.at + d); else { S.at += d; render(); } }
  function render() {
    if (S.view !== 'home') renderBoard();
    const list = ['home', 'who', 'overview'].includes(S.view);
    $('games').classList.toggle('tlist', list); $('games').classList.toggle('seqdone', S.view === 'train' && S.state === 'done'); $('gleave').hidden = list;
    ({ home: renderHome, who: renderWho, overview: renderOverview, report: renderReport, train: renderTrain })[S.view]();
  }
  $('gleave').onclick = leave;
  $('gvolta').onclick = () => step(-1); $('gavanca').onclick = () => step(1);
  $('gflip').onclick = () => { S.flipped = !S.flipped; renderBoard(); };
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('mode-games') || /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  document.addEventListener('modechange', e => { if (e.detail === 'games') { if (D.games.some(g => !g.color) && S.view === 'home') S.view = 'who'; render(); } });
  window.__games = { S, D, fromBoard, openOverview, addText, importCc, openReport, diagnose };
}
