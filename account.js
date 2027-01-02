// Conta: entra com o Google e mantém o progresso igual em todos os aparelhos. Sem conta, nada sai do navegador.
import { canon, hash, merge, mergeGames } from './merge.js?v=1';
import CONFIG from './firebase-config.js?v=2';

const KEYS = { cursos: 'xadrez-cursos-v1', taticas: 'xadrez-taticas-v1', meio: 'xadrez-meio-jogo-v1' }, GAMES = 'xadrez-partidas-v1';
const PREFS = ['xadrez-aparencia', 'xadrez-avaliar-lances', 'xadrez-bot', 'xadrez-esconder-lances', 'xadrez-plano-posicao', 'xadrez-setas'];
const SHARDS = Array.from({ length: 8 }, (_, i) => 'g' + i), PARTS = [...Object.keys(KEYS), 'prefs', 'meta', ...SHARDS], STATE = 'xadrez-conta';
const shardOf = id => 'g' + [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % 8;
const isShard = p => SHARDS.includes(p);
const parse = s => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- dados deste aparelho ----------
// devolve cada parte; missing marca o que não existe aqui (navegador limpo), para não ser lido como "apagado"
function readLocal() {
  const o = {}, missing = new Set();
  for (const p in KEYS) { const v = parse(localStorage.getItem(KEYS[p])); if (!v) missing.add(p); o[p] = v || {}; }
  o.prefs = {}; PREFS.forEach(k => { const v = localStorage.getItem(k); if (v != null) o.prefs[k] = v; });
  if (!Object.keys(o.prefs).length) missing.add('prefs');
  const D = parse(localStorage.getItem(GAMES)); SHARDS.forEach(s => { o[s] = {}; });
  if (!D) { missing.add('meta'); SHARDS.forEach(s => missing.add(s)); o.meta = {}; }
  else { const { games = [], ...meta } = D; o.meta = meta; games.forEach(g => { o[shardOf(g.id)][g.id] = g; }); }
  return { o, missing };
}
function writeLocal(vals, before) {
  const changed = Object.keys(vals).filter(p => canon(vals[p]) !== canon(before[p])); if (!changed.length) return;
  const all = { ...before, ...vals };
  changed.forEach(p => { if (KEYS[p]) localStorage.setItem(KEYS[p], JSON.stringify(vals[p])); });
  if (changed.includes('prefs')) Object.entries(vals.prefs).forEach(([k, v]) => { if (PREFS.includes(k)) localStorage.setItem(k, v); });
  if (changed.some(p => p === 'meta' || isShard(p))) localStorage.setItem(GAMES, JSON.stringify({ ...all.meta, games: SHARDS.flatMap(s => Object.values(all[s])) }));
  document.dispatchEvent(new CustomEvent('dataloaded'));
}
const hashes = games => Object.fromEntries(Object.entries(games).map(([id, g]) => [id, hash(canon(g))]));
const baseOf = (p, v) => (isShard(p) ? hashes(v) : v);
const hasData = o => PARTS.some(p => p !== 'prefs' && p !== 'meta' && Object.keys(o[p]).length && !(p === 'meio' && !o.meio.count)) || false;

// junta as partes pedidas; base e remote têm só o que existe
function mergeAll(parts, base, local, remote, force) {
  const out = {}, b = base.meta, l = local.meta, r = remote.meta || {};
  if (parts.includes('meta')) out.meta = merge('meta', b, l, r);
  const gone = new Set((out.meta || l).gone || []); if (force) force.forEach(id => gone.delete(id));
  const wipe = m => !!b && (m.wiped || 0) !== (b.wiped || 0);
  parts.forEach(p => {
    if (p === 'meta') return;
    out[p] = isShard(p) ? mergeGames(base[p] || {}, local[p], remote[p] || {}, { gone, wipeL: wipe(l), wipeR: wipe(r) }) : merge(p, base[p], local[p], remote[p] || {});
  });
  if (force) out.meta.gone = [...gone];
  return out;
}

// ---------- conta ----------
let fb = null, loading = null, user = null, status = 'idle', lastAt = 0, errTxt = '', running = null, again = false, timer = null, since = 0, ask = false;
const loadState = () => parse(localStorage.getItem(STATE)) || {};
const saveState = s => { try { localStorage.setItem(STATE, JSON.stringify(s)); } catch (e) {} };

function load() { // bibliotecas só são baixadas por quem usa a conta
  if (!CONFIG) return Promise.reject(new Error('sem configuração'));
  return loading || (loading = (async () => {
    const [A0, A, F] = await Promise.all([import('./vendor/firebase/firebase-app.js'), import('./vendor/firebase/firebase-auth.js'), import('./vendor/firebase/firebase-firestore-lite.js')]);
    const { emulator, ...cfg } = CONFIG, app = A0.initializeApp(cfg), auth = A.getAuth(app), db = F.getFirestore(app);
    auth.languageCode = 'pt-BR';
    if (emulator) { A.connectAuthEmulator(auth, `http://${emulator.host}:${emulator.auth}`, { disableWarnings: true }); F.connectFirestoreEmulator(db, emulator.host, emulator.db); }
    fb = { A, F, auth, db, signIn: (emulator && emulator.signIn) || (() => A.signInWithPopup(auth, new A.GoogleAuthProvider())) };
    await auth.authStateReady();
    A.onAuthStateChanged(auth, onUser);
    return fb;
  })().catch(e => { loading = null; throw e; }));
}
function onUser(u) {
  user = u;
  if (!u) { const s = loadState(); if (s.on) saveState({ ...s, on: false }); status = 'idle'; ask = false; draw(); return; }
  const s = loadState();
  // este aparelho tem progresso de outra conta: não misturar sem perguntar
  if (s.uid && s.uid !== u.uid && hasData(readLocal().o)) { ask = true; draw(); setOpen(true); return; }
  if (s.uid !== u.uid) saveState({ uid: u.uid, on: true, vers: {}, base: {} }); else saveState({ ...s, on: true });
  draw(); sync();
}
const ref = (uid, p) => fb.F.doc(fb.db, 'users', uid, 'dados', p);

async function syncOnce() {
  const uid = user.uid, { F, db } = fb, st0 = loadState(), { o: local, missing } = readLocal();
  const res = await F.runTransaction(db, async t => {
    const ix = await t.get(ref(uid, 'indice')), vers = ix.exists() ? { ...ix.data().v } : {};
    const fresh = !ix.exists(); // conta nova (ou apagada): nada do que há aqui pode ser tratado como "removido lá"
    const base = {}, seen = fresh ? {} : st0.vers || {};
    if (!fresh) PARTS.forEach(p => { if (!missing.has(p) && st0.base && st0.base[p] !== undefined) base[p] = st0.base[p]; });
    const need = PARTS.filter(p => vers[p] !== seen[p] || (base[p] === undefined ? Object.keys(local[p]).length || vers[p] : canon(baseOf(p, local[p])) !== canon(base[p])));
    if (!need.length) return null;
    if (need.some(isShard) && !need.includes('meta')) need.push('meta');
    const snaps = await Promise.all(need.map(p => t.get(ref(uid, p)))), remote = {};
    snaps.forEach((s, i) => { if (s.exists()) remote[need[i]] = parse(s.data().v) || {}; });
    const out = mergeAll(need, base, local, remote);
    const write = need.filter(p => remote[p] === undefined || canon(out[p]) !== canon(remote[p]));
    write.forEach(p => { t.set(ref(uid, p), { v: JSON.stringify(out[p]) }); vers[p] = (vers[p] || 0) + 1; });
    if (write.length) t.set(ref(uid, 'indice'), { v: vers, at: F.serverTimestamp() });
    return { need, out, vers };
  });
  if (!user || user.uid !== uid || !res) return;
  // se algo mudou aqui durante o envio, junta de novo por cima em vez de sobrescrever
  const now = readLocal().o, final = {}, snapBase = {};
  res.need.forEach(p => { snapBase[p] = baseOf(p, local[p]); });
  const redo = mergeAll(res.need, snapBase, now, res.out);
  res.need.forEach(p => { final[p] = canon(now[p]) === canon(local[p]) ? res.out[p] : redo[p]; });
  writeLocal(final, now);
  const st = loadState(), base = { ...(st.base || {}) };
  res.need.forEach(p => { base[p] = baseOf(p, res.out[p]); });
  saveState({ ...st, uid, on: true, vers: res.vers, base });
}
function sync() {
  clearTimeout(timer); timer = null; since = 0;
  if (!user || !fb || ask) return Promise.resolve();
  if (running) { again = true; return running; }
  status = 'busy'; draw();
  return running = (async () => {
    try { do { again = false; await syncOnce(); } while (again); status = 'ok'; lastAt = Date.now(); errTxt = ''; }
    catch (e) {
      status = navigator.onLine === false || /unavailable|network|deadline/.test(e.code || '') ? 'off' : 'err';
      errTxt = e.code === 'resource-exhausted' ? 'O limite gratuito de hoje acabou. O site tenta de novo amanhã.' : e.code === 'permission-denied' ? 'O banco recusou o acesso. Confira as regras no console do Firebase.' : 'Não consegui salvar na conta agora.';
      console.warn('sincronização', e); clearTimeout(timer); timer = setTimeout(sync, 60000);
    }
    running = null; draw();
  })();
}
// espera uma pausa nas mudanças, mas nunca mais que 30 s
function later() {
  if (!user || ask) return;
  since = since || Date.now(); clearTimeout(timer);
  timer = setTimeout(sync, Math.max(0, Math.min(4000, since + 30000 - Date.now())));
}
document.addEventListener('datasaved', later);
addEventListener('online', () => sync());
addEventListener('storage', e => { if (e.key === GAMES || Object.values(KEYS).includes(e.key) || PREFS.includes(e.key)) document.dispatchEvent(new CustomEvent('dataloaded')); }); // outra aba mudou os dados
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (timer) sync(); return; }
  document.dispatchEvent(new CustomEvent('dataloaded'));
  if (Date.now() - lastAt > 30000) sync();
});

// ---------- cópia em arquivo ----------
function download() {
  const { o } = readLocal(), d = new Date(), day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'treinador-de-xadrez', v: 1, dados: o })], { type: 'application/json' }));
  a.download = `treinador-xadrez-${day}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function restore(file) {
  const f = parse(await file.text()), d = f && f.app === 'treinador-de-xadrez' && f.dados;
  if (!d || typeof d !== 'object') throw new Error('arquivo');
  const src = {}; PARTS.forEach(p => { src[p] = d[p] && typeof d[p] === 'object' && !Array.isArray(d[p]) ? d[p] : {}; });
  SHARDS.forEach(s => Object.entries(src[s]).forEach(([id, g]) => { if (!g || !Array.isArray(g.sans) || g.id !== id) throw new Error('arquivo'); }));
  const { o } = readLocal(), out = mergeAll(PARTS, {}, o, src, SHARDS.flatMap(s => Object.keys(src[s])));
  writeLocal(out, o); later();
}

// ---------- painel ----------
const css = document.createElement('style');
css.textContent = `.acc-wrap{position:relative}.look-btn.acc-btn{position:relative}
.acc-dot{position:absolute;top:4px;right:4px;width:9px;height:9px;border-radius:50%;box-shadow:0 0 0 2px var(--deep);background:#7ed3a2}.acc-dot.busy{background:#e9c46a}.acc-dot.off,.acc-dot.err{background:#e98a74}
.acc-pop p{margin:0 0 12px;font-size:14.5px;line-height:1.5}.acc-pop .row{gap:10px}.acc-who{display:flex;align-items:center;gap:12px;margin-bottom:12px}.acc-who>span:first-child{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft,#e1efe7);color:var(--accent);font-family:var(--serif);font-size:20px}
.acc-who div{min-width:0;overflow-wrap:anywhere;line-height:1.35}.acc-sep{border-top:1px solid var(--line);margin:18px 0 16px}.acc-err{color:var(--danger)}
@media (min-width:601px){.acc-pop{width:min(380px,92vw)}}
@media (max-width:600px){.acc-btn .lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.look-btn.acc-btn{padding-inline:10px}}`;
document.head.appendChild(css);
const wrap = document.createElement('div'); wrap.className = 'acc-wrap';
wrap.innerHTML = `<button class="btn look-btn acc-btn" id="accbtn" aria-expanded="false" aria-controls="accpop"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.8 20c.8-3.9 3.6-5.8 7.2-5.8s6.4 1.9 7.2 5.8"/></svg><span class="lbl">Conta</span><span class="acc-dot" hidden></span></button><div class="look-back" hidden></div><div class="look-pop acc-pop" id="accpop" role="dialog" aria-label="Conta" hidden></div>`;
const host = document.querySelector('header .hleft'), look = host.querySelector('.look-wrap'); // theme.js põe o botão Aparência dentro de .hright
const right = document.createElement('div'); right.className = 'hright'; right.append(wrap); host.append(right); if (look) right.append(look);
const btn = wrap.querySelector('#accbtn'), pop = wrap.querySelector('#accpop'), back = wrap.querySelector('.look-back'), dot = wrap.querySelector('.acc-dot');
let open = false, note = '', busy = false, stuck = false;
// sair tira os dados da pessoa deste aparelho, mas só depois de garantir que estão na conta
async function signOut(force) {
  if (!force) {
    await sync();
    if (status !== 'ok') { stuck = true; draw(); return; }
  }
  ask = true; clearTimeout(timer); // nada mais é enviado a partir daqui
  await fb.A.signOut(fb.auth);
  [...Object.values(KEYS), GAMES, ...PREFS, STATE, 'xadrez-partida', 'xadrez-treinar'].forEach(k => localStorage.removeItem(k));
  location.reload(); // zera também o que os treinos têm na memória
}
const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function setOpen(v) {
  open = v; pop.hidden = back.hidden = !v; btn.setAttribute('aria-expanded', v);
  if (v) { draw(); if (CONFIG && !fb) load().then(draw, () => { note = 'Não consegui carregar o login. Confira a internet e abra este painel de novo.'; draw(); }); } else note = '';
}
function draw() {
  dot.hidden = !user; dot.className = 'acc-dot ' + (ask ? 'err' : status);
  btn.title = user ? 'Conta conectada' : 'Conta e cópia dos dados';
  if (!open) return;
  const msg = note ? `<p class="acc-err" role="status">${esc(note)}</p>` : '';
  const st = { busy: 'Salvando…', ok: `Salvo na conta às ${hm(lastAt)}.`, off: 'Sem internet: seu progresso está guardado neste aparelho e vai para a conta quando a conexão voltar.', err: errTxt, idle: '' }[status];
  const name = user ? user.displayName || user.email || 'Sua conta' : '';
  const top = !CONFIG ? '<p>Seu progresso fica guardado só neste navegador. Baixe uma cópia antes de limpar os dados dele ou para levar a outro aparelho.</p>'
    : ask ? `<p>Este aparelho tem progresso de outra conta. O que fazer ao entrar como <b>${esc(user.email || name)}</b>?</p><div class="row"><button class="btn primary" id="acc-only">Usar só o da conta</button><button class="btn soft" id="acc-join">Juntar os dois</button><button class="btn" id="acc-out">Cancelar</button></div><p class="small muted" style="margin:12px 0 0">“Usar só o da conta” tira deste aparelho o progresso que está aqui. Se ele não foi salvo na outra conta, baixe uma cópia antes.</p>`
    : user && stuck ? `<p class="acc-err" role="status">Não consegui salvar suas últimas mudanças na conta. Se sair agora, o que ainda não foi salvo será perdido.</p><div class="row"><button class="btn primary" id="acc-stay">Continuar conectado</button><button class="btn" id="acc-force">Sair mesmo assim</button></div>`
    : user ? `<div class="acc-who"><span aria-hidden="true">${esc(name[0].toUpperCase())}</span><div><b>${esc(name)}</b><br><span class="muted small">${esc(user.email && user.email !== name ? user.email : '')}</span></div></div><p role="status" class="${status === 'err' ? 'acc-err' : ''}">${esc(st)}</p><div class="row"><button class="btn soft" id="acc-sync" ${status === 'busy' ? 'disabled' : ''}>Salvar agora</button><button class="btn" id="acc-out">Sair</button></div><p class="small muted" style="margin:12px 0 0">Ao sair, seu progresso, suas preferências e a partida aberta são tirados deste aparelho. O progresso e as preferências continuam na sua conta.</p>`
    : `<p>Entre para guardar cursos, táticas, meio-jogo e partidas na sua conta. O progresso fica igual no computador e no celular, mesmo se você limpar o navegador.</p><div class="row"><button class="btn primary" id="acc-in" ${fb && !busy ? '' : 'disabled'}>${busy ? 'Entrando…' : 'Entrar com Google'}</button></div><p class="small muted" style="margin:12px 0 0">O que você já fez aqui é somado ao que estiver na conta. O site recebe só seu nome, e-mail e foto do Google.</p>`;
  pop.innerHTML = `<div class="look-head"><b>Conta</b><button class="btn sm" id="acc-close">Fechar</button></div><h4>${user && !ask ? 'Conta conectada' : CONFIG ? 'Salvar na conta' : 'Seu progresso'}</h4>${msg}${top}
    <div class="acc-sep"></div><h4>Cópia em arquivo</h4><p>Guarda tudo em um arquivo. Ao restaurar, o conteúdo é somado ao que já está aqui.</p><div class="row"><button class="btn soft" id="acc-down">Baixar cópia</button><button class="btn" id="acc-up">Restaurar cópia</button><input type="file" id="acc-file" accept="application/json,.json" hidden></div>
    ${user && !ask ? '<div class="acc-sep"></div><button class="linkbtn" id="acc-del">Apagar minha conta e os dados salvos nela</button>' : ''}`;
  const on = (id, f) => { const e = pop.querySelector('#' + id); if (e) e.onclick = () => f(e); };
  on('acc-close', () => { setOpen(false); btn.focus(); });
  on('acc-in', async () => { // a janela do Google precisa abrir no próprio clique
    note = ''; const p = fb.signIn(fb); busy = true; draw();
    try { await p; } catch (e) {
      const c = e.code || ''; note = /popup-closed|cancelled/.test(c) ? '' : /popup-blocked/.test(c) ? 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.' : /unauthorized-domain|operation-not-supported/.test(c) ? 'O login só funciona no site público.' : /network/.test(c) ? 'Sem conexão com o Google. Confira a internet e tente de novo.' : 'Não consegui entrar. Tente de novo.';
      if (note) console.warn('login', e);
    }
    busy = false; draw();
  });
  on('acc-sync', () => sync());
  on('acc-out', async b => { b.disabled = true; note = ''; if (ask) { ask = false; await fb.A.signOut(fb.auth); return; } try { await signOut(false); } catch (e) { console.warn('sair', e); note = 'Não consegui sair. Tente de novo.'; ask = false; draw(); } });
  on('acc-force', () => signOut(true)); on('acc-stay', () => { stuck = false; draw(); });
  on('acc-join', () => { ask = false; saveState({ uid: user.uid, on: true, vers: {}, base: {} }); sync(); });
  on('acc-only', () => { ask = false; [...Object.values(KEYS), GAMES].forEach(k => localStorage.removeItem(k)); saveState({ uid: user.uid, on: true, vers: {}, base: {} }); document.dispatchEvent(new CustomEvent('dataloaded')); sync(); });
  on('acc-down', download);
  const file = pop.querySelector('#acc-file'); on('acc-up', () => file.click());
  file.onchange = async () => { if (!file.files[0]) return; try { await restore(file.files[0]); note = ''; draw(); pop.querySelector('#acc-up').textContent = 'Cópia restaurada'; } catch (e) { note = 'Este arquivo não é uma cópia feita por este site.'; draw(); } };
  on('acc-del', async b => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar a conta. O progresso deste aparelho continua aqui.'; return; }
    const { A, F, db, auth } = fb, u = user; note = '';
    try {
      if (running) await running;
      if (!CONFIG.emulator) await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
      ask = true; clearTimeout(timer); // nada pode ser reenviado enquanto apaga
      const w = F.writeBatch(db); ['indice', ...PARTS].forEach(p => w.delete(ref(u.uid, p))); await w.commit();
      await A.deleteUser(auth.currentUser); localStorage.removeItem(STATE);
    } catch (e) { ask = false; console.warn('apagar conta', e); note = /popup/.test(e.code || '') ? 'Para apagar, confirme sua conta na janela do Google.' : 'Não consegui apagar a conta. Tente de novo.'; draw(); }
  });
}
btn.onclick = () => setOpen(!open);
back.onclick = () => setOpen(false);
document.addEventListener('click', e => { if (open && e.isTrusted && e.target.isConnected && !wrap.contains(e.target)) setOpen(false); }, true);
document.addEventListener('keydown', e => { if (open && e.key === 'Escape') { setOpen(false); btn.focus(); } });
if (CONFIG && loadState().on) load().catch(() => { status = 'off'; draw(); });
window.__account = { sync, readLocal, state: () => ({ user: user && user.uid, status, ask, errTxt }), fb: () => fb };
