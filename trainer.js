import { thumb } from './theme.js?v=10';
import { Chess } from './chess.js';
import { TR_COURSES } from './courses.js?v=4';
// ===================== Treino de aberturas (aprender → praticar) =====================
{
  const TFILES = 'abcdefgh';
  const TGLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  const TFIG = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658' };
  const tq = id => document.getElementById(id);
  const tesc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tfigSan = s => s.replace(/[KQRBN]/g, ch => '<span class="fig">' + TFIG[ch] + '\uFE0E</span>');
  const tfigText = s => s.replace(/(^|[\s(.,;\/–-])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g, (m, a, p) => a + '<span class="fig">' + TFIG[p] + '\uFE0E</span>');
  const tnote = s => tfigText(tesc(s));
  const sqFR = sq => [TFILES.indexOf(sq[0]), +sq[1]];

  // ---------- progresso (neste navegador e, com conta, em todos os aparelhos) ----------
  const PKEY = 'xadrez-cursos-v1';
  let PROG = {};
  try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { PROG = {}; }
  const saveProg = () => { try { localStorage.setItem(PKEY, JSON.stringify(PROG)); } catch (e) {} document.dispatchEvent(new Event('datasaved')); };
  // a conta (ou outra aba) trouxe dados novos
  document.addEventListener('dataloaded', () => {
    try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { return; }
    if (document.body.classList.contains('mode-trainer') && (T.view === 'courses' || T.view === 'course')) renderTrainer();
  });
  const lineProg = (c, l) => ((PROG[c.id] = PROG[c.id] || {})[l.id] = PROG[c.id][l.id] || { learned: false, mastered: false, best: null, runs: 0 });

  // ---------- estado ----------
  const T = {
    view: 'courses',     // courses | course | session | done
    course: null, line: null, lineIdx: -1,
    phase: 'learn',      // learn | practice
    g: null, moves: [], ply: 0,
    mistakes: 0, wrongHere: 0, hintLevel: 0,
    busy: false, sel: null, last: null, wrongSq: null,
    msg: null,           // {kind, html}
    queue: null,         // fila de "praticar todas"
    timer: null,
    flipped: false,
    viewPly: null,       // lance em exibição ao rever a linha (null = posição atual)
  };

  // ---------- modo da página ----------
  // três abas: Jogar, Treinar (Aberturas, Táticas e Meio-jogo) e Minhas partidas
  const TRAIN = ['trainer', 'tactics', 'middle'], TKEY = 'xadrez-treinar';
  const lastTrain = () => { try { const m = localStorage.getItem(TKEY); return TRAIN.includes(m) ? m : 'trainer'; } catch (e) { return 'trainer'; } };
  function setMode(m) {
    const train = TRAIN.includes(m);
    [...TRAIN, 'games'].forEach(k => document.body.classList.toggle('mode-' + k, m === k));
    document.querySelectorAll('.mode-btn').forEach(b => { const on = b.dataset.mode ? b.dataset.mode === m : train; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    document.getElementById('submodes').hidden = !train;
    if (train) try { localStorage.setItem(TKEY, m); } catch (e) {}
    if (m === 'trainer') { renderTrainer(); }
    document.dispatchEvent(new CustomEvent('modechange', { detail: m }));
  }
  document.querySelectorAll('.mode-btn').forEach(b => b.onclick = () => setMode(b.dataset.mode || lastTrain()));

  // ---------- tabuleiro ----------
  const boardEl = tq('tboard'), arrowsEl = tq('tarrows');
  // aviso grande de "linha concluída" por cima do tabuleiro
  const ovEl = document.createElement('div');
  ovEl.className = 'tdone-ov'; ovEl.hidden = true;
  arrowsEl.parentElement.appendChild(ovEl);
  function order() {
    const out = [];
    const ranks = T.flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    const files = T.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (const r of ranks) for (const f of files) out.push(TFILES[f] + r);
    return out;
  }
  function center(sq) { const [f, r] = sqFR(sq); return [(T.flipped ? 7 - f : f) + 0.5, (T.flipped ? r - 1 : 8 - r) + 0.5]; }
  function arrow(from, to, color, width, op) {
    const [x1, y1] = center(from), [x2, y2] = center(to);
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    const head = 0.42, ex = x2 - ux * head, ey = y2 - uy * head, sx = x1 + ux * 0.25, sy = y1 + uy * 0.25, px = -uy, py = ux;
    return `<g opacity="${op}"><line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><polygon points="${x2 - ux * 0.08},${y2 - uy * 0.08} ${ex + px * 0.26},${ey + py * 0.26} ${ex - px * 0.26},${ey - py * 0.26}" fill="${color}"/></g>`;
  }
  function expectedMove() {
    if (!T.g || T.ply >= T.moves.length) return null;
    const g2 = new Chess(T.g.fen());
    try { return g2.move(T.moves[T.ply]); } catch (e) { return null; }
  }
  function renderBoard() {
    const rev = T.viewPly !== null;
    const g = rev ? new Chess() : T.g || new Chess();
    let last = T.last;
    if (rev) { last = null; for (let i = 0; i < T.viewPly; i++) last = g.move(T.moves[i]); }
    const legal = T.sel ? g.moves({ square: T.sel, verbose: true }) : [];
    const targets = new Set(legal.map(m => m.to));
    const exp = !rev && T.view === 'session' && !T.busy && userTurn() ? expectedMove() : null;
    const showFrom = exp && (T.phase === 'learn' || T.hintLevel >= 1);
    boardEl.innerHTML = '';
    order().forEach((sq, i) => {
      const [f, r] = sqFR(sq);
      const d = document.createElement('div');
      d.className = 'sq ' + ((f + r) % 2 === 1 ? 'light' : 'dark');
      d.dataset.sq = sq;
      if (last && (last.from === sq || last.to === sq)) d.classList.add('last');
      if (T.sel === sq) d.classList.add('sel');
      if (T.wrongSq === sq) d.classList.add('wrong');
      if (showFrom && exp.from === sq) d.classList.add('hintsq');
      const p = g.get(sq);
      if (p) {
        const s = document.createElement('span');
        s.className = 'pc ' + (p.color === 'w' ? 'pw' : 'pb');
        s.textContent = TGLYPH[p.type] + '\uFE0E';
        d.appendChild(s);
      }
      if (targets.has(sq)) { const dot = document.createElement('i'); dot.className = 'dot ' + (p ? 'cap' : ''); d.appendChild(dot); }
      const col = i % 8, row = Math.floor(i / 8);
      if (col === 0) { const c = document.createElement('b'); c.className = 'crd rk'; c.textContent = r; d.appendChild(c); }
      if (row === 7) { const c = document.createElement('b'); c.className = 'crd fl'; c.textContent = TFILES[f]; d.appendChild(c); }
      boardEl.appendChild(d);
    });
    let svg = '';
    if (exp && (T.phase === 'learn' || T.hintLevel >= 2)) svg += arrow(exp.from, exp.to, '#3f8f5f', 0.2, 0.85);
    arrowsEl.innerHTML = svg;
    tq('tback').disabled = !canStep(-1);
    tq('tfwd').disabled = !canStep(1);
  }
  // rever os lances já jogados, sem mexer no treino em andamento
  const canStep = d => {
    if ((T.view !== 'session' && T.view !== 'done') || T.wrongSq) return false;
    const to = (T.viewPly === null ? T.ply : T.viewPly) + d;
    return to >= 0 && to <= T.ply;
  };
  function viewAt(n) {
    T.viewPly = n === T.ply ? null : n;
    T.sel = null; T.ovOpen = false; ovEl.hidden = true;
    renderBoard();
    tq('tpanel').querySelectorAll('.tm.done').forEach(e => e.classList.toggle('cur', +e.dataset.ply === n));
  }
  const step = d => { if (canStep(d)) viewAt((T.viewPly === null ? T.ply : T.viewPly) + d); };
  const userTurn = () => T.g && T.course && T.g.turn() === T.course.color;

  // interação (clique ou arrastar)
  let drag = null;
  boardEl.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sq');
    if (T.viewPly !== null) { viewAt(T.ply); return; } // tocar no tabuleiro volta à posição atual
    if (!el || T.view !== 'session' || T.busy || !userTurn()) return;
    const sq = el.dataset.sq, p = T.g.get(sq);
    if (T.sel && T.sel !== sq && tryUserMove(T.sel, sq)) return;
    if (p && p.color === T.g.turn()) {
      const again = T.sel === sq;
      T.sel = sq; renderBoard();
      const pc = boardEl.querySelector(`.sq[data-sq="${sq}"] .pc`);
      if (pc) {
        const ghost = pc.cloneNode(true); ghost.classList.add('ghost');
        const size = el.getBoundingClientRect().width;
        ghost.style.width = ghost.style.height = size + 'px';
        ghost.style.fontSize = getComputedStyle(pc).fontSize;
        ghost.style.opacity = 0;
        document.body.appendChild(ghost);
        drag = { from: sq, again, ghost, size, moved: false, x0: e.clientX, y0: e.clientY, pc };
        boardEl.setPointerCapture(e.pointerId);
      }
    } else { T.sel = null; renderBoard(); }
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
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = el && el.closest && el.closest('.sq');
    if (d.moved && sqEl && sqEl.dataset.sq !== d.from && tryUserMove(d.from, sqEl.dataset.sq)) return;
    if (d.again && !d.moved) T.sel = null; // segundo clique na mesma peça: tira a seleção
    renderBoard();
  });
  boardEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; renderBoard(); } });

  // ---------- algoritmo da sessão ----------
  function noteFor(ply) { // ply: 1-based
    const L = T.line, C = T.course;
    if (L.notes && L.notes[ply]) return L.notes[ply];
    const prefix = T.moves.slice(0, ply).join(' ');
    return (C.base && C.base[prefix]) || '';
  }
  // telas pequenas: tabuleiro no topo da tela, para a explicação caber logo abaixo dele
  const small = matchMedia('(max-width:920px)');
  const showBoard = () => { if (small.matches) tq('tstatus').parentElement.scrollIntoView(); };
  const showTop = () => { if (small.matches) scrollTo(0, 0); };
  function leaveLine() {
    clearTimeout(T.timer);
    T.view = 'course'; T.queue = null; T.g = new Chess(); T.last = null;
    renderTrainer();
    // volta para a linha treinada na lista
    const b = tq('tpanel').querySelector(`[data-learn="${T.lineIdx}"]`), r = b && b.getBoundingClientRect();
    if (r && (r.top < 0 || r.bottom > innerHeight)) b.closest('li').scrollIntoView({ block: 'center' });
  }
  function startLine(idx, phase) {
    clearTimeout(T.timer);
    T.lineIdx = idx; T.line = T.course.lines[idx];
    T.moves = T.line.moves.split(' ');
    T.phase = phase; T.g = new Chess(); T.ply = 0;
    T.mistakes = 0; T.wrongHere = 0; T.hintLevel = 0;
    T.sel = null; T.last = null; T.wrongSq = null; T.busy = false;
    T.flipped = T.course.color === 'b';
    T.view = 'session';
    T.msg = phase === 'learn'
      ? { kind: 'info', html: 'Fase 1, <b>Aprender</b>: siga a seta verde. Cada lance vem com a explicação.' }
      : { kind: 'info', html: 'Fase 2, <b>Praticar</b>: agora sem ajuda. Se errar, o lance volta e você tenta de novo.' };
    advance();
    showBoard();
  }
  function advance() {
    T.wrongHere = 0; T.hintLevel = 0; T.sel = null;
    if (T.ply >= T.moves.length) { finishLine(); return; }
    if (!userTurn()) {
      T.busy = true; renderTrainer();
      T.timer = setTimeout(() => {
        const m = T.g.move(T.moves[T.ply]);
        T.last = m; T.ply++;
        const n = noteFor(T.ply);
        if (T.phase === 'learn' || /^ERRO/.test(n)) {
          T.msg = { kind: /^ERRO/.test(n) ? 'warn' : 'opp', html: `<b>Oponente: ${tfigSan(m.san)}</b>${n ? ' — ' + tnote(n) : ''}` };
        } else T.msg = { kind: 'opp', html: `Oponente jogou <b>${tfigSan(m.san)}</b>. Sua vez.` };
        T.busy = false;
        advance();
      }, T.ply === 0 ? 500 : 650);
      return;
    }
    // vez do usuário
    if (T.phase === 'learn') {
      const exp = expectedMove();
      const n = noteFor(T.ply + 1);
      const prev = T.msg && T.msg.kind === 'opp' || T.msg && T.msg.kind === 'warn' ? T.msg.html + '<hr>' : '';
      T.msg = { kind: 'learn', html: `${prev}Sua vez: jogue <b>${tfigSan(exp.san)}</b>.${n ? '<br><span class="why">' + tnote(n) + '</span>' : ''}` };
    }
    renderTrainer();
  }
  function tryUserMove(from, to) {
    const g = T.g;
    const cands = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!cands.length) return false;
    const mv = cands.find(m => !m.promotion || m.promotion === 'q') || cands[0];
    const expSan = T.moves[T.ply];
    T.sel = null;
    if (mv.san === expSan) {
      const m = g.move(mv.san);
      T.last = m; T.ply++; T.wrongSq = null;
      const n = noteFor(T.ply);
      if (T.phase === 'learn') T.msg = { kind: 'ok', html: `✓ <b>${tfigSan(m.san)}</b>${n ? ' — ' + tnote(n) : ''}` };
      else T.msg = { kind: 'ok', html: `✓ Correto: <b>${tfigSan(m.san)}</b>${T.hintLevel ? '' : ''}` };
      renderTrainer();
      T.timer = setTimeout(advance, T.phase === 'learn' ? 250 : 150);
      return true;
    }
    // lance errado: mostra, depois volta
    const wrong = g.move(mv.san);
    T.last = wrong; T.wrongSq = wrong.to; T.busy = true;
    T.wrongHere++;
    if (T.phase === 'practice') {
      T.mistakes++;
      T.hintLevel = Math.min(2, T.wrongHere - 1); // 2º erro: destaca a peça; 3º: mostra a seta
      T.msg = { kind: 'bad', html: `✗ <b>${tfigSan(wrong.san)}</b> não é o lance desta linha. Voltando… ${T.wrongHere >= 2 ? (T.wrongHere >= 3 ? 'Siga a seta.' : 'Dica: a peça certa está destacada.') : 'Tente de novo.'}` };
    } else {
      const exp = new Chess(g.fen()); exp.undo();
      T.msg = { kind: 'bad', html: `✗ <b>${tfigSan(wrong.san)}</b> não é o lance da linha. O correto é <b>${tfigSan(expSan)}</b>: siga a seta verde.` };
    }
    renderTrainer();
    T.timer = setTimeout(() => {
      g.undo();
      const h = g.history({ verbose: true });
      T.last = h[h.length - 1] || null; T.wrongSq = null; T.busy = false;
      renderTrainer();
    }, 750);
    return true;
  }
  function finishLine() {
    const c = T.course, l = T.line, p = lineProg(c, l);
    T.view = 'done'; T.ovOpen = true;
    if (T.phase === 'learn') { p.learned = true; }
    else {
      p.learned = true; p.runs++;
      if (T.mistakes === 0) p.mastered = true;
      p.best = p.best == null ? T.mistakes : Math.min(p.best, T.mistakes);
    }
    saveProg();
    renderTrainer();
  }
  function nextLineIdx() {
    const lines = T.course.lines;
    for (let k = 1; k <= lines.length; k++) {
      const i = (T.lineIdx + k) % lines.length;
      if (!lineProg(T.course, lines[i]).mastered) return i;
    }
    return (T.lineIdx + 1) % lines.length;
  }
  function startQueue() {
    const c = T.course;
    const learned = c.lines.map((l, i) => [l, i]).filter(([l]) => lineProg(c, l).learned).map(([, i]) => i);
    if (!learned.length) return;
    for (let i = learned.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [learned[i], learned[j]] = [learned[j], learned[i]]; }
    T.queue = { list: learned, pos: 0, errors: 0 };
    startLine(learned[0], 'practice');
  }

  // ---------- painéis ----------
  const BACK = '<svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>';
  function statusBadge(p) {
    if (p.mastered) return '<span class="tbadge m">✓ dominada</span>';
    if (p.learned) return '<span class="tbadge l">aprendida</span>';
    return '<span class="tbadge n">nova</span>';
  }
  // posição que identifica a abertura: os lances que todas as linhas do curso têm em comum
  function courseGame(c) {
    const g = new Chess(), all = c.lines.map(l => l.moves.split(' '));
    for (let i = 0; all.every(m => m[i] && m[i] === all[0][i]); i++) g.move(all[0][i]);
    return g;
  }
  function renderTrainer() {
    if (T.view === 'course' && T.course) { T.g = courseGame(T.course); T.last = null; }
    T.viewPly = null;
    renderBoard();
    ovEl.hidden = !(T.view === 'done' && T.ovOpen);
    const inLine = T.view === 'session' || T.view === 'done';
    tq('trainer').classList.toggle('tlist', !inLine);
    tq('tleave').hidden = !inLine;
    const panel = tq('tpanel');
    const status = tq('tstatus');
    if (T.view === 'courses' || !T.course) {
      T.g = T.g || new Chess();
      status.textContent = 'Escolha uma abertura ou defesa para treinar';
      const card = (c, i) => {
        const done = c.lines.filter(l => lineProg(c, l).mastered).length;
        return `<button class="tcourse" data-c="${i}">${thumb(courseGame(c).fen(), c.color === 'b')}<span class="tc-txt"><span class="tc-name">${tesc(c.name)} <small>${c.eco}</small></span><span class="tc-blurb">${tfigText(tesc(c.blurb))}</span>
            <span class="tc-prog"><span class="tbar"><i style="width:${(done / c.lines.length) * 100}%"></i></span>${done}/${c.lines.length} linhas dominadas</span></span></button>`;
      };
      const section = (color, title, desc) => `<h4 class="sec">${title}</h4><p class="muted small">${desc}</p>` + TR_COURSES.map((c, i) => c.color === color ? card(c, i) : '').join('');
      panel.innerHTML = `<div class="panel"><h3>Aberturas e defesas</h3><p class="muted small">Cada linha é ensinada em duas fases: primeiro você <b>aprende</b> seguindo as setas, depois <b>pratica</b> sem ajuda até acertar tudo. Além das linhas principais, há linhas com <b>erros comuns do oponente</b> para você aprender a punir.</p>
        ${section('w', 'Aberturas', 'Você joga de Brancas.')}
        ${section('b', 'Defesas', 'Você joga de Pretas.')}</div>`;
      panel.querySelectorAll('.tcourse').forEach(b => b.onclick = () => { T.course = TR_COURSES[+b.dataset.c]; T.view = 'course'; T.g = new Chess(); T.last = null; T.flipped = T.course.color === 'b'; renderTrainer(); showTop(); });
      return;
    }
    const c = T.course;
    if (T.view === 'course') {
      status.textContent = `${c.name} · você joga de ${c.color === 'w' ? 'Brancas' : 'Pretas'}`;
      const learnedN = c.lines.filter(l => lineProg(c, l).learned).length;
      const group = (g, title, desc) => `<h4 class="sec">${title}</h4><p class="muted small">${desc}</p><ul class="tlines">` + c.lines.map((l, i) => [l, i]).filter(([l]) => l.group === g).map(([l, i]) => {
        const p = lineProg(c, l);
        const nUser = l.moves.split(' ').filter((_, k) => (k % 2 === 0) === (c.color === 'w')).length;
        return `<li><div><b>${tfigText(tesc(l.name))}</b> ${statusBadge(p)}<div class="muted small">${nUser} lances seus${p.runs ? ` · melhor prática: ${p.best} erro${p.best === 1 ? '' : 's'}` : ''}</div></div>
          <div class="tl-btns"><button class="btn sm ${p.learned ? '' : 'soft'}" data-learn="${i}">Aprender</button><button class="btn sm ${p.learned ? 'soft' : ''}" data-prac="${i}" ${p.learned ? '' : 'disabled title="Aprenda a linha primeiro"'}>Praticar</button></div></li>`;
      }).join('') + '</ul>';
      tq('tpanel').innerHTML = `<div class="panel"><button class="linkbtn" id="tcourses">${BACK}Aberturas e defesas</button>
        <h3 style="margin-top:8px">${tesc(c.name)}</h3><p class="small">${tesc(c.intro)}</p>
        <div class="row"><button class="btn primary" id="tqueue" ${learnedN ? '' : 'disabled'}>Praticar todas as aprendidas (${learnedN})</button><button class="linkbtn" id="treset">Zerar progresso</button></div>
        ${(c.groups || [['main', 'Linhas principais', ''], ['error', 'Erros possíveis do oponente', '']]).map(([g, t, d]) => group(g, tfigText(tesc(t)), tesc(d))).join('')}</div>`;
      tq('tcourses').onclick = () => { T.view = 'courses'; T.course = null; renderTrainer(); showTop(); };
      tq('tqueue').onclick = startQueue;
      tq('treset').onclick = e => { // dois cliques em vez de confirm(), que é bloqueado em páginas incorporadas
        const b = e.currentTarget;
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar seu progresso'; return; }
        delete PROG[c.id]; saveProg(); renderTrainer(); toastT('Progresso zerado.');
      };
      panel.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => { T.queue = null; startLine(+b.dataset.learn, 'learn'); });
      panel.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { T.queue = null; startLine(+b.dataset.prac, 'practice'); });
      return;
    }
    const l = T.line;
    const userIdx = T.moves.map((m, k) => k).filter(k => (k % 2 === 0) === (c.color === 'w'));
    const doneUser = userIdx.filter(k => k < T.ply).length;
    // lista de lances da linha
    let movesHtml = '';
    for (let k = 0; k < T.moves.length; k += 2) {
      const cell = j => j >= T.moves.length ? '<span></span>' : (j < T.ply ? `<button class="tm done" data-ply="${j + 1}">${tfigSan(T.moves[j])}</button>` : `<span class="tm hidden">${T.phase === 'learn' || T.view === 'done' ? tfigSan(T.moves[j]) : '•••'}</span>`);
      movesHtml += `<span class="mn">${k / 2 + 1}.</span>${cell(k)}${cell(k + 1)}`;
    }
    const phaseTag = T.phase === 'learn' ? '<span class="tphase learn">1 · Aprender</span>' : '<span class="tphase prac">2 · Praticar</span>';
    const queueTag = T.queue ? `<span class="muted small"> · Revisão ${T.queue.pos + 1}/${T.queue.list.length}</span>` : '';
    if (T.view === 'session') {
      status.innerHTML = `${userTurn() && !T.busy ? 'Sua vez' : 'Oponente jogando…'} · ${tesc(c.name)}`;
      tq('tpanel').innerHTML = `<div class="panel tsess">
        <div class="thead"><button class="linkbtn" id="texit">${BACK}${tesc(c.name)}</button>${phaseTag}${queueTag}</div>
        <h3 class="tlname">${tfigText(tesc(l.name))}</h3>
        <div class="tprog"><span class="tbar"><i style="width:${(doneUser / userIdx.length) * 100}%"></i></span><span class="small muted">${doneUser}/${userIdx.length} lances</span></div>
        <div class="tmsg ${T.msg ? T.msg.kind : ''}">${T.msg ? T.msg.html : ''}</div>
        ${T.phase === 'practice' ? `<div class="row"><button class="btn sm" id="thint" ${userTurn() && !T.busy && T.hintLevel < 2 ? '' : 'disabled'}>Dica</button><span class="small muted">Erros: <b>${T.mistakes}</b></span></div>` : ''}
        <div class="tmoves">${movesHtml}</div>
        <div class="row"><button class="btn sm" id="trestart">Reiniciar linha</button>${T.phase === 'learn' ? `<button class="btn sm" id="tskip">Ir direto para a prática</button>` : `<button class="btn sm" id="trelearn">Ver com ajuda</button>`}</div></div>`;
      tq('texit').onclick = leaveLine;
      tq('trestart').onclick = () => startLine(T.lineIdx, T.phase);
      const sk = tq('tskip'); if (sk) sk.onclick = () => startLine(T.lineIdx, 'practice');
      const rl = tq('trelearn'); if (rl) rl.onclick = () => { T.queue = null; startLine(T.lineIdx, 'learn'); };
      const h = tq('thint'); if (h) h.onclick = () => { T.hintLevel = Math.min(2, T.hintLevel + 1); T.mistakes++; renderTrainer(); };
      return;
    }
    // concluída
    const p = lineProg(c, l);
    let title, body, btns;
    if (T.phase === 'learn') {
      title = 'Linha aprendida!';
      body = `Agora repita a mesma linha <b>sem ajuda</b>. ${l.plan ? '<br><br><b>Plano a partir daqui:</b> ' + tnote(l.plan) : ''}`;
      btns = `<button class="btn primary" id="tpractice">Praticar esta linha</button><button class="btn" id="trelearn2">Ver de novo</button>`;
    } else {
      const perfect = T.mistakes === 0;
      title = perfect ? 'Perfeito! Linha dominada ✓' : `Linha concluída com ${T.mistakes} erro${T.mistakes === 1 ? '' : 's'}`;
      body = (perfect ? 'Você jogou todos os lances sem ajuda.' : 'Repita até acertar tudo sem erros para marcar como dominada.') + (l.plan ? '<br><br><b>Plano a partir daqui:</b> ' + tnote(l.plan) : '');
      if (T.queue) {
        T.queue.errors += T.mistakes;
        const more = T.queue.pos + 1 < T.queue.list.length;
        btns = more ? `<button class="btn primary" id="tqnext">Próxima da revisão (${T.queue.pos + 2}/${T.queue.list.length})</button>` : '';
        if (!more) body += `<br><br><b>Revisão completa:</b> ${T.queue.list.length} linhas, ${T.queue.errors} erro${T.queue.errors === 1 ? '' : 's'} no total.`;
        btns += `<button class="btn" id="tagain">Repetir esta linha</button>`;
      } else {
        btns = `<button class="btn ${perfect ? '' : 'primary'}" id="tagain">Repetir</button><button class="btn ${perfect ? 'primary' : ''}" id="tnext">Próxima linha</button>`;
      }
    }
    btns += '<button class="btn" id="tpick">Escolher outra linha</button>';
    if (T.phase === 'practice') btns += `<button class="btn" id="tbot">Jogar contra o bot daqui</button>`;
    status.textContent = `${c.name} · linha concluída`;
    tq('tpanel').innerHTML = `<div class="panel tsess">
      <div class="thead"><button class="linkbtn" id="texit">${BACK}${tesc(c.name)}</button>${phaseTag}${queueTag}</div>
      <h3 class="tlname">${tfigText(tesc(l.name))}</h3>
      <div class="tdone"><h4>${title}</h4><p class="small">${body}</p></div>
      <div class="row">${btns}</div>
      <div class="tmoves">${movesHtml}</div>
      <div id="tmiddle" hidden><p class="small" style="margin:16px 0 8px">Há um treino de meio-jogo que começa nesta posição.</p><button class="btn soft" id="tmiddlego">Treinar o plano daqui</button></div></div>`;
    if (window.__middle) window.__middle.find(c.id, l.id).then(ex => {
      const box = tq('tmiddle');
      if (!ex || !box || T.line !== l && c.lines[T.lineIdx] !== l) return;
      box.hidden = false; tq('tmiddlego').onclick = () => window.__middle.go(ex);
    }, () => {});
    tq('texit').onclick = leaveLine;
    const bind = (id, fn) => { const el = tq(id); if (el) el.onclick = fn; };
    bind('tpick', leaveLine);
    bind('tpractice', () => startLine(T.lineIdx, 'practice'));
    bind('trelearn2', () => startLine(T.lineIdx, 'learn'));
    bind('tagain', () => startLine(T.lineIdx, 'practice'));
    bind('tnext', () => { const i = nextLineIdx(); startLine(i, lineProg(c, c.lines[i]).learned ? 'practice' : 'learn'); });
    bind('tbot', () => {
      if (!window.__app || !window.__app.openBotDialog) { toastT('O bot ainda está carregando. Tente de novo em instantes.'); return; }
      T.ovOpen = false; ovEl.hidden = true;
      setMode('play');
      window.__app.openBotDialog({ sans: T.moves.slice(), color: c.color, name: l.name });
      const d = document.getElementById('botdlg'); if (d) d.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    bind('tqnext', () => { T.queue.pos++; startLine(T.queue.list[T.queue.pos], 'practice'); });
    const sub = T.phase === 'learn' ? 'Agora repita a linha sem ajuda.' : (T.mistakes === 0 ? 'Todos os lances certos, sem ajuda.' : 'Repita sem erros para marcar como dominada.');
    ovEl.innerHTML = `<div class="tdone-card"><h4>${title}</h4><p><b>${tfigText(tesc(l.name))}</b></p><p>${sub}</p><div class="row">${btns.replace(/ id="/g, ' data-act="')}</div><button class="linkbtn" data-close>Ver o tabuleiro</button></div>`;
    ovEl.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const t = tq(b.dataset.act); if (t) t.click(); });
    ovEl.querySelector('[data-close]').onclick = () => { T.ovOpen = false; ovEl.hidden = true; };
  }

  let ttimer;
  function toastT(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.className = 'on';
    clearTimeout(ttimer); ttimer = setTimeout(() => t.classList.remove('on'), 3500);
  }
  tq('tpanel').addEventListener('click', e => { const b = e.target.closest('.tm.done'); if (b && !T.wrongSq) viewAt(+b.dataset.ply); });
  tq('tleave').onclick = leaveLine;
  tq('tback').onclick = () => step(-1);
  tq('tfwd').onclick = () => step(1);
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('mode-trainer') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
  });
  tq('tflip').onclick = () => { T.flipped = !T.flipped; renderBoard(); };
  T.g = new Chess();
  function openCourse(c) { clearTimeout(T.timer); Object.assign(T, { course: c, view: 'course', queue: null, g: new Chess(), last: null, sel: null, flipped: c.color === 'b' }); setMode('trainer'); showTop(); }
  window.__trainer = { T, startLine, setMode, openCourse, TR_COURSES };
}
