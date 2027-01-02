// Aparência: cores do tabuleiro e estilo das peças (salvo neste navegador)
const PALETTES = [
  ['salvia', 'Sálvia', '#ece6d6', '#86a07a'],
  ['marrom', 'Marrom clássico', '#f0d9b5', '#b58863'],
  ['torneio', 'Verde torneio', '#eeeed2', '#769656'],
  ['azul', 'Azul gelo', '#dee3e6', '#8ca2ad'],
  ['madeira', 'Madeira', '#e8c99b', '#a8743f'],
  ['marmore', 'Mármore', '#e6e6e2', '#9a9a94'],
  ['lavanda', 'Lavanda', '#e9e3f2', '#9b86bd'],
  ['oceano', 'Oceano', '#d9e8ee', '#4f7f93'],
];
// cores das setas por tabuleiro: [seu lance (verde), oponente (azul), Stockfish (laranja), mouse (amarelo)]
const ARROWS = {
  salvia: ['#08803c', '#1c56b0', '#f05a00', '#ffc400'],
  marrom: ['#16a34a', '#1f5fd1', '#ff4d00', '#ffd500'],
  torneio: ['#057a37', '#1a4fb5', '#ff5a00', '#ffd000'],
  azul: ['#11943f', '#0f3a8a', '#ff5a00', '#ffc400'],
  madeira: ['#139c45', '#1d58c9', '#e0301e', '#ffe14d'],
  marmore: ['#0f9442', '#1f5fd1', '#ff5a00', '#ffc400'],
  lavanda: ['#0b8a3e', '#123f96', '#ff5a00', '#ffc400'],
  oceano: ['#1fb85c', '#0a2557', '#ff6a00', '#ffd000'],
};
const SETS = [
  ['classicas', 'Clássicas', 'estilo Lichess/Wikipedia', 'pieces-classicas.svg'],
  ['staunty', 'Staunty', 'modernas, arredondadas', 'pieces-staunty.svg'],
  ['simbolos', 'Símbolos', 'caracteres de texto', null],
];
// sons dos lances: [id, nome, descrição, tocar(t, captura)]
const SOUNDS = [
  ['classico', 'Clássico', 'batida seca', (t, c) => { if (c) { knock(t, 0.9, 1500); knock(t + 0.05, 0.7, 900); } else knock(t, 0.7, 1100); }],
  ['madeira', 'Madeira', 'grave e encorpado', (t, c) => { knock(t, 0.8, 520, 0.14, 1.6, 4); tone(t, 0.35, 170, 110, 0.12); if (c) knock(t + 0.06, 0.75, 800, 0.12, 1.6, 4); }],
  ['suave', 'Suave', 'baixo e abafado', (t, c) => { tone(t, 0.25, 240, 160, 0.1); if (c) tone(t + 0.07, 0.22, 200, 130, 0.1); }],
  ['clique', 'Clique', 'curto e agudo', (t, c) => { knock(t, 0.6, 3200, 0.03, 2, 8); if (c) knock(t + 0.04, 0.5, 2400, 0.03, 2, 8); }],
  ['bolha', 'Bolha', 'leve, tipo "pop"', (t, c) => { tone(t, 0.3, 700, 280, 0.08); if (c) tone(t + 0.06, 0.28, 900, 350, 0.08); }],
];
const KEY = 'xadrez-aparencia';
let pref = { pal: 'salvia', set: 'staunty', sound: true, anim: true, soundType: 'classico' };
try { Object.assign(pref, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) {} document.dispatchEvent(new Event('datasaved')); };
// a conta (ou outra aba) trouxe outra aparência: aplica na hora
document.addEventListener('dataloaded', () => {
  let n; try { n = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return; }
  if (!n || JSON.stringify({ ...pref, ...n }) === JSON.stringify(pref)) return;
  Object.assign(pref, n); apply(); renderPop();
});
const GLYPH_TYPE = { '\u265A': 'k', '\u265B': 'q', '\u265C': 'r', '\u265D': 'b', '\u265E': 'n', '\u265F': 'p' };
const loaded = {};

const holder = document.createElement('div');
holder.setAttribute('aria-hidden', 'true');
holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
document.body.appendChild(holder);

function loadSet(s) {
  if (!s[3] || loaded[s[0]]) return Promise.resolve(!!loaded[s[0]] || !s[3]);
  return fetch(s[3]).then(r => r.text()).then(t => {
    const svg = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
    const p = s[0] + '-';
    svg.querySelectorAll('[id]').forEach(e => { e.id = p + e.id; });
    svg.querySelectorAll('*').forEach(e => {
      for (const a of [...e.attributes]) {
        if (/url\(#/.test(a.value)) e.setAttribute(a.name, a.value.replace(/url\(#/g, 'url(#' + p));
        if ((a.name === 'href' || a.name === 'xlink:href') && a.value[0] === '#') e.setAttribute(a.name, '#' + p + a.value.slice(1));
      }
    });
    holder.appendChild(document.importNode(svg, true));
    loaded[s[0]] = true;
    return true;
  }).catch(() => false);
}

// miniatura de uma posição, para as listas
export function thumb(fen, flipped) {
  let sq = [];
  fen.split(' ')[0].replace(/\//g, '').split('').forEach(ch => { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) sq.push(''); else sq.push(ch); });
  if (flipped) sq = sq.reverse();
  const glyph = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  return `<span class="thumb" aria-hidden="true">${sq.map((p, i) => `<i${(Math.floor(i / 8) + i % 8) % 2 ? ' class="d"' : ''}>${p ? `<span class="pc ${p === p.toUpperCase() ? 'pw' : 'pb'}">${glyph[p.toLowerCase()]}\uFE0E</span>` : ''}</i>`).join('')}</span>`;
}

function convert(root) {
  const set = SETS.find(s => s[0] === pref.set);
  if (!set || !set[3] || !loaded[set[0]]) return;
  root.querySelectorAll('.pc:not([data-pcset="' + set[0] + '"])').forEach(el => {
    if (el.closest('.look-pcs')) return;
    const ch = (el.dataset.glyph || el.textContent || '').trim()[0];
    const t = GLYPH_TYPE[ch];
    if (!t) return;
    el.dataset.glyph = ch;
    const c = el.classList.contains('pw') ? 'w' : 'b';
    el.dataset.pcset = set[0];
    el.classList.add('svgpc');
    el.innerHTML = `<svg viewBox="0 0 40 40" aria-label=""><use href="#${set[0]}-${c}${t}"/></svg>`;
  });
}
function unconvert(root) {
  root.querySelectorAll('.pc[data-pcset]').forEach(el => {
    if (el.closest('.look-pcs')) return;
    el.textContent = el.dataset.glyph + '\uFE0E';
    el.classList.remove('svgpc');
    delete el.dataset.pcset;
  });
}

function apply() {
  const pal = PALETTES.find(p => p[0] === pref.pal) || PALETTES[0];
  const r = document.documentElement.style;
  r.setProperty('--light', pal[2]);
  r.setProperty('--dark', pal[3]);
  const ar = ARROWS[pal[0]] || ARROWS.salvia;
  ['--ar-me', '--ar-opp', '--ar-eng', '--ar-hov'].forEach((k, i) => r.setProperty(k, ar[i]));
  const set = SETS.find(s => s[0] === pref.set) || SETS[1];
  if (!set[3]) { unconvert(document.body); return; }
  loadSet(set).then(ok => { if (ok) { unconvert(document.body); convert(document.body); } });
}

// converte as peças sempre que um tabuleiro é redesenhado
let pending = false;
new MutationObserver(() => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; convert(document.body); });
}).observe(document.body, { childList: true, subtree: true });

// ---------- botão e painel "Aparência" ----------
const css = document.createElement('style');
css.textContent = `
.pc.svgpc{display:flex;align-items:center;justify-content:center;width:92%;height:92%;-webkit-text-stroke:0;text-shadow:none;font-size:0}
.pc.svgpc svg{width:100%;height:100%;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
.ghost.svgpc,.ghost .svgpc{width:100%;height:100%}
.promo-in .pc.svgpc{width:62px;height:62px;padding:6px}
.look-wrap{position:relative}
#arrows,#tarrows,#parrows,#marrows{filter:drop-shadow(0 0 1px rgba(255,255,255,.9)) drop-shadow(0 1px 2px rgba(0,0,0,.55))}
:is(#arrows,#tarrows,#parrows,#marrows) [stroke="#3f8f5f"]{stroke:var(--ar-me)}:is(#arrows,#tarrows,#parrows,#marrows) [fill="#3f8f5f"]{fill:var(--ar-me)}
:is(#arrows,#tarrows,#parrows,#marrows) [stroke="#4a7fb5"]{stroke:var(--ar-opp)}:is(#arrows,#tarrows,#parrows,#marrows) [fill="#4a7fb5"]{fill:var(--ar-opp)}
:is(#arrows,#tarrows,#parrows,#marrows) [stroke="#c8642a"]{stroke:var(--ar-eng)}:is(#arrows,#tarrows,#parrows,#marrows) [fill="#c8642a"]{fill:var(--ar-eng)}
:is(#arrows,#tarrows,#parrows,#marrows) [stroke="#e8a33d"]{stroke:var(--ar-hov)}:is(#arrows,#tarrows,#parrows,#marrows) [fill="#e8a33d"]{fill:var(--ar-hov)}
:is(#arrows,#tarrows,#parrows,#marrows) g[opacity="0.55"]{opacity:.78}
:is(#arrows,#tarrows,#parrows,#marrows) g:not([opacity="0.55"]){opacity:.95}
.look-btn{color:#fff;background:rgba(255,255,255,.09);box-shadow:none}
.look-btn:hover,.look-btn[aria-expanded=true]{background:rgba(255,255,255,.18);box-shadow:none}
.look-btn .sw{display:inline-grid;grid-template-columns:7px 7px;grid-template-rows:7px 7px;border-radius:3px;overflow:hidden}
.look-pop{position:absolute;top:calc(100% + 10px);right:0;z-index:300;width:min(440px,92vw);max-height:calc(100vh - 90px);overflow-y:auto;overscroll-behavior:contain;background:var(--card);color:var(--ink);border-radius:var(--r-l);padding:20px;box-shadow:var(--shadow-up)}
.look-pop :focus-visible{outline-color:var(--accent)}
.look-pop[hidden]{display:none}
.look-pop h4{margin:0 0 10px;font-family:var(--serif);font-size:18px;font-weight:500}
.look-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:20px}
.look-opt{border:0;background:var(--soft);border-radius:var(--r-m);padding:10px 6px 8px;cursor:pointer;font:inherit;font-size:12.5px;line-height:1.3;color:var(--ink);display:flex;flex-direction:column;align-items:center;gap:6px;transition:background .18s,box-shadow .18s}
.look-opt:hover{background:var(--hover)}
.look-opt.on{background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--accent)}
.look-mini{display:grid;grid-template-columns:repeat(4,12px);grid-template-rows:repeat(4,12px);border-radius:4px;overflow:hidden}
.look-sets{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.look-sets .look-opt{padding:10px 6px}
.look-pcs{display:flex;gap:2px;height:30px;align-items:center;border-radius:4px;padding:0 3px}
.look-pcs .pc{font-size:24px}
.look-pcs .pc.svgpc{width:28px;height:28px}
.look-note{font-size:12.5px;line-height:1.45;color:var(--muted);margin:10px 0 0}
.look-back,.look-head{display:none}
/* telas pequenas: painel preso à parte de baixo da tela, com rolagem própria */
@media (max-width:920px){
.look-back:not([hidden]){display:block;position:fixed;inset:0;z-index:299;background:rgba(15,30,22,.5)}
.look-pop{position:fixed;top:auto;bottom:0;left:0;right:0;width:100%;max-width:520px;margin:0 auto;max-height:80vh;max-height:80dvh;overflow-y:auto;overscroll-behavior:contain;border-radius:22px 22px 0 0;padding:0 14px calc(14px + env(safe-area-inset-bottom))}
.look-head{display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:1;margin:0 -14px 10px;padding:10px 14px;background:var(--card);border-bottom:1px solid var(--line)}
.look-head b{font-family:var(--serif);font-weight:500;font-size:20px}
.look-opt{min-width:0;overflow-wrap:anywhere}
body.look-open{overflow:hidden}
}
@media (max-width:360px){.look-pcs .pc.svgpc{width:22px;height:22px}.look-pcs .pc{font-size:20px}}
`;
document.head.appendChild(css);

const wrap = document.createElement('div');
wrap.className = 'look-wrap';
wrap.innerHTML = `<button class="btn look-btn" id="lookbtn" aria-expanded="false" aria-controls="lookpop"><span class="sw"></span>Aparência</button><div class="look-back" id="lookback" hidden></div><div class="look-pop" id="lookpop" role="dialog" aria-label="Aparência" hidden></div>`;
const hleft = document.querySelector('header .hright') || document.querySelector('header .hleft') || document.querySelector('header');
hleft.appendChild(wrap);
const btn = wrap.querySelector('#lookbtn'), pop = wrap.querySelector('#lookpop');

function pcHtml(ch, white) { return `<span class="pc ${white ? 'pw' : 'pb'}">${ch}\uFE0E</span>`; }
function renderPop() {
  const pal = PALETTES.find(p => p[0] === pref.pal) || PALETTES[0];
  btn.querySelector('.sw').innerHTML = [pal[2], pal[3], pal[3], pal[2]].map(c => `<i style="background:${c}"></i>`).join('');
  pop.innerHTML = `<div class="look-head"><b>Aparência</b><button class="btn sm" id="lookclose">Fechar</button></div><h4>Cores do tabuleiro</h4><div class="look-grid">${PALETTES.map(p => `
    <button class="look-opt ${p[0] === pref.pal ? 'on' : ''}" data-pal="${p[0]}" aria-pressed="${p[0] === pref.pal}">
      <span class="look-mini">${Array.from({ length: 16 }, (_, k) => `<i style="background:${(Math.floor(k / 4) + k % 4) % 2 ? p[3] : p[2]}"></i>`).join('')}</span>${p[1]}</button>`).join('')}</div>
    <h4>Peças</h4><div class="look-sets">${SETS.map(s => `
    <button class="look-opt ${s[0] === pref.set ? 'on' : ''}" data-set="${s[0]}" aria-pressed="${s[0] === pref.set}">
      <span class="look-pcs" data-preview="${s[0]}" style="background:${pal[2]}">${pcHtml('\u265E', true)}${pcHtml('\u265B', false)}${pcHtml('\u265D', true)}</span><b>${s[1]}</b><span style="color:var(--muted)">${s[2]}</span></button>`).join('')}</div>
    <h4 style="margin-top:20px">Som dos lances</h4><div class="look-sets">${SOUNDS.map(s => `
    <button class="look-opt ${s[0] === (pref.soundType || 'classico') ? 'on' : ''}" data-snd="${s[0]}" aria-pressed="${s[0] === (pref.soundType || 'classico')}"><b>${s[1]}</b><span style="color:var(--muted)">${s[2]}</span></button>`).join('')}</div>
    <p class="look-note" style="margin-top:6px">Clique num som para ouvir um lance e uma captura.</p>
    <h4 style="margin-top:20px">Lances</h4><div class="row"><label class="tog"><input type="checkbox" id="lk-sound" ${pref.sound !== false ? 'checked' : ''}> Som das peças</label><label class="tog"><input type="checkbox" id="lk-anim" ${pref.anim !== false ? 'checked' : ''}> Animação</label></div>
    <p class="look-note">A escolha vale para todos os tabuleiros e fica salva neste navegador. Peças Clássicas: CC BY-SA 3.0 (Wikimedia, Cburnett). Staunty: CC BY-NC-SA 4.0 (Lichess).</p>`;
  pop.querySelector('#lookclose').onclick = () => { setOpen(false); btn.focus(); };
  // pré-visualização de cada conjunto com o próprio desenho
  SETS.forEach(s => {
    const box = pop.querySelector(`[data-preview="${s[0]}"]`);
    if (!s[3]) return;
    loadSet(s).then(ok => {
      if (!ok) return;
      box.querySelectorAll('.pc').forEach(el => {
        const t = GLYPH_TYPE[el.textContent.trim()[0]], c = el.classList.contains('pw') ? 'w' : 'b';
        el.classList.add('svgpc'); el.dataset.pcset = s[0]; el.dataset.glyph = el.textContent.trim()[0];
        el.innerHTML = `<svg viewBox="0 0 40 40"><use href="#${s[0]}-${c}${t}"/></svg>`;
      });
    });
  });
  pop.querySelectorAll('[data-pal]').forEach(b => b.onclick = () => { pref.pal = b.dataset.pal; save(); apply(); renderPop(); });
  pop.querySelector('#lk-sound').onchange = e => { pref.sound = e.target.checked; save(); if (pref.sound) playSound(false); };
  pop.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => {
    pref.soundType = b.dataset.snd; pref.sound = true; save(); renderPop();
    playSound(false); setTimeout(() => playSound(true), 450);
  });
  pop.querySelector('#lk-anim').onchange = e => { pref.anim = e.target.checked; save(); };
  pop.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { pref.set = b.dataset.set; save(); apply(); renderPop(); });
}
function setOpen(open) {
  pop.hidden = wrap.querySelector('#lookback').hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('look-open', open);
}
btn.onclick = e => {
  e.stopPropagation();
  const open = pop.hidden;
  setOpen(open);
  if (open) { renderPop(); pop.scrollTop = 0; }
};
// o fundo é um elemento próprio porque o iPhone não envia cliques em áreas vazias da página
wrap.querySelector('#lookback').onclick = () => setOpen(false);
pop.addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', e => { if (!pop.hidden && !wrap.contains(e.target)) setOpen(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { setOpen(false); btn.focus(); } });

// ---------- som e animação dos lances (nos dois tabuleiros) ----------
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function knock(t0, vol, freq, len = 0.09, q = 1.2, pw = 6) {
  const a = actx;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, pw);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0);
}
function tone(t0, vol, f0, f1, dur) {
  const a = actx, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function playSound(capture) {
  if (pref.sound === false) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime + 0.01;
  const s = SOUNDS.find(x => x[0] === pref.soundType) || SOUNDS[0];
  s[3](t, capture);
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let downAt = null, dragged = false, dragEnd = 0;
document.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; dragged = false; if (pref.sound !== false) audio(); }, true);
document.addEventListener('pointermove', e => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) dragged = true; }, true);
document.addEventListener('pointerup', () => { if (dragged) dragEnd = performance.now(); downAt = null; dragged = false; }, true);

function snap(board) {
  const m = new Map();
  board.querySelectorAll('.sq').forEach((sq, i) => {
    const pc = sq.querySelector('.pc'); if (!pc) return;
    const g = (pc.dataset.glyph || pc.textContent || '').trim()[0];
    m.set(sq.dataset.sq || String(i), (pc.classList.contains('pw') ? 'w' : 'b') + g);
  });
  return m;
}
function sqEl(board, k) { return board.querySelector(`.sq[data-sq="${k}"]`) || board.querySelectorAll('.sq')[+k]; }
function slide(board, from, to) {
  const fEl = sqEl(board, from), tEl = sqEl(board, to); if (!fEl || !tEl) return;
  const pc = tEl.querySelector('.pc'); if (!pc) return;
  const r0 = fEl.getBoundingClientRect(), r1 = tEl.getBoundingClientRect(), pr = pc.getBoundingClientRect();
  const fly = pc.cloneNode(true);
  fly.classList.add('ghost', 'fly');
  fly.style.cssText = `position:fixed;left:${r0.left + pr.left - r1.left}px;top:${r0.top + pr.top - r1.top}px;width:${pr.width}px;height:${pr.height}px;font-size:${getComputedStyle(pc).fontSize};margin:0`;
  document.body.appendChild(fly);
  pc.style.visibility = 'hidden';
  fly.getBoundingClientRect();
  fly.style.transition = 'transform .2s cubic-bezier(.25,.8,.35,1)';
  fly.style.transform = `translate(${r1.left - r0.left}px,${r1.top - r0.top}px)`;
  let over = false;
  const done = () => { if (over) return; over = true; fly.remove(); pc.style.visibility = ''; };
  fly.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 320);
}
function diffBoards(board, a, b) {
  const gone = [], came = [];
  a.forEach((v, k) => { if (b.get(k) !== v) gone.push([k, v]); });
  b.forEach((v, k) => { if (a.get(k) !== v) came.push([k, v]); });
  if (!came.length || came.length > 2 || gone.length > 4) return; // girar, reiniciar etc.: sem som
  playSound(b.size < a.size);
  if (pref.anim === false || reduceMotion.matches || performance.now() - dragEnd < 250) return;
  document.querySelectorAll('.fly').forEach(e => e.remove()); // lances seguidos: não sobrepor animações
  convert(board);
  came.forEach(([to, v]) => {
    const from = gone.find(([k, w]) => w === v && k !== to) || (came.length === 1 ? gone.find(([k, w]) => w[0] === v[0] && k !== to) : null);
    if (from) slide(board, from[0], to);
  });
}
function watchBoard(board) {
  if (!board) return;
  let prev = snap(board);
  new MutationObserver(() => { const cur = snap(board); diffBoards(board, prev, cur); prev = cur; })
    .observe(board, { childList: true, subtree: true });
}
watchBoard(document.getElementById('board'));

// ---------- ligar/desligar a avaliação de cada lance (★, ?!, ?, ?? e avisos) ----------
{
  const GKEY = 'xadrez-avaliar-lances';
  const gcss = document.createElement('style');
  gcss.textContent = 'body.no-grade #moves .an{display:none}body.no-grade #toast[class*="t-"]{display:none}';
  document.head.appendChild(gcss);
  let on = true;
  try { on = localStorage.getItem(GKEY) !== '0'; } catch (e) {}
  const setGrade = v => { on = v; document.body.classList.toggle('no-grade', !v); try { localStorage.setItem(GKEY, v ? '1' : '0'); } catch (e) {} };
  setGrade(on);
  const cb = document.getElementById('grade-on');
  if (cb) { cb.checked = on; cb.onchange = () => { setGrade(cb.checked); document.dispatchEvent(new Event('datasaved')); }; }
  document.addEventListener('dataloaded', () => { let v; try { v = localStorage.getItem(GKEY); } catch (e) { return; } if (v != null && (v !== '0') !== on) { setGrade(v !== '0'); if (cb) cb.checked = on; } });
}
watchBoard(document.getElementById('tboard'));
watchBoard(document.getElementById('pboard'));
watchBoard(document.getElementById('mboard'));
watchBoard(document.getElementById('gboard'));

// ---------- página parada: os painéis não podem encolher a página a cada lance ----------
{
  const m = document.querySelector('main');
  if (m) {
    m.style.overflowAnchor = 'none';
    let max = 0;
    const keep = () => { const h = m.offsetHeight; if (h > max) { max = h; m.style.minHeight = max + 'px'; } };
    new MutationObserver(keep).observe(m, { childList: true, subtree: true, characterData: true });
    let w = innerWidth;
    addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; max = 0; m.style.minHeight = ''; keep(); });
    keep();
  }
}

renderPop();
apply();
