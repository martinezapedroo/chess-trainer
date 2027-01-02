import { Chess } from './chess.js';
import { TR_COURSES } from './courses.js?v=4';
import { thumb } from './theme.js?v=10';
// ===================== Treino de meio-jogo (planos depois da abertura) =====================
// Os exercícios ficam em middlegame.json, gerado por tools/montar-meio-jogo.py a partir de tools/meio-jogo.txt.
// Todos os lances já vêm avaliados: aqui não é preciso o motor.
{
  const FILE = 'middlegame.json?v=1';
  const TAGS = {
    rei: ['Ataque ao rei', 'Juntar peças e abrir linhas contra o roque.'],
    centro: ['Centro e espaço', 'Usar os peões centrais para ganhar tempo e casas.'],
    pecas: ['Peças ativas', 'Levar cada peça para a casa onde ela mais incomoda.'],
    coluna: ['Colunas abertas', 'Abrir uma coluna e entrar por ela com a torre.'],
    fracos: ['Peões fracos', 'Criar alvos que o adversário tem de defender.'],
    isolado: ['Peão isolado', 'Bloquear o do adversário ou avançar o seu na hora certa.'],
    bispos: ['Par de bispos', 'Ficar com os dois bispos e abrir o jogo para eles.'],
    flanco: ['Avanço na ala da dama', 'Ganhar espaço com os peões do lado da dama.'],
    trocas: ['Trocas certas', 'Trocar a peça que segura o plano do adversário.'],
  };
  const BACK = '<svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>';
  const FILES = 'abcdefgh';
  const GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  const FIG = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658' };
  const PIECE = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
  const $ = id => document.getElementById(id);
  const fig = s => String(s).replace(/(^|[^A-Za-z])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g, (m, a, p) => `${a}<span class="fig">${FIG[p]}\uFE0E</span>`);
  // chance de pontuar (0 a 1) a partir da avaliação em centipeões
  const win = cp => 1 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp))));
  const OK_LOSS = 0.04; // até aqui, outro lance também é aceito como bom
  const evalTxt = cp => Math.abs(cp) > 9000 ? (cp > 0 ? 'mate a seu favor' : 'mate contra você') : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',');
  const course = id => TR_COURSES.find(c => c.id === id);
  const lineName = e => course(e.c).lines.find(l => l.id === e.l).name;
  const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;

  // ---------- progresso (só neste navegador) ----------
  const PKEY = 'xadrez-meio-jogo-v1';
  // done[id] = { ok: plano e lances certos sem ajuda na última vez, at: nº do exercício em que apareceu }
  let PROG = {};
  try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { PROG = {}; }
  PROG.done = PROG.done || {}; PROG.count = PROG.count || 0;
  const save = () => { try { localStorage.setItem(PKEY, JSON.stringify(PROG)); } catch (e) {} document.dispatchEvent(new Event('datasaved')); };
  document.addEventListener('dataloaded', () => {
    try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { return; }
    PROG.done = PROG.done || {}; PROG.count = PROG.count || 0;
    if (document.body.classList.contains('mode-middle') && S.view !== 'puzzle') render();
  });

  // ---------- estado ----------
  const S = {
    view: 'home',      // home | list | puzzle
    list: null, failed: false, filter: null, // filtro: { k: 'c' | 'th', v }, ou null para todos misturados
    ex: null, color: 'w',
    state: 'idle',     // intro | plan | play | wait | done
    sans: [], pos: [], // lances do exercício e posições (pos[0] = antes do primeiro lance do adversário)
    at: 0,             // posição em exibição
    step: 0,           // qual par (lance dele, lance meu) está em jogo
    plans: [], planBad: [], errs: [], helps: 0, hint: 0, tookAlt: null,
    msg: null, sel: null, wrongSq: null, temp: null, flipped: false, timer: null,
  };
  let loading = null;
  const load = () => loading = loading || fetch(FILE).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => { S.list = d; S.failed = false; return d; })
    .catch(e => { loading = null; S.failed = true; throw e; });

  // ---------- tabuleiro ----------
  const boardEl = $('mboard'), arrowsEl = $('marrows');
  const xy = sq => { const f = FILES.indexOf(sq[0]), r = +sq[1]; return [(S.flipped ? 7 - f : f) + 0.5, (S.flipped ? r - 1 : 8 - r) + 0.5]; };
  function arrow(from, to, color) {
    const [x1, y1] = xy(from), [x2, y2] = xy(to), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const ex = x2 - ux * 0.42, ey = y2 - uy * 0.42;
    return `<g opacity="0.85"><line x1="${x1 + ux * 0.25}" y1="${y1 + uy * 0.25}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="0.2" stroke-linecap="round"/><polygon points="${x2 - ux * 0.08},${y2 - uy * 0.08} ${ex - uy * 0.26},${ey + ux * 0.26} ${ex + uy * 0.26},${ey - ux * 0.26}" fill="${color}"/></g>`;
  }
  const uci = m => m.from + m.to + (m.promotion || '');
  const live = () => S.at === S.pos.length - 1;
  const want = () => new Chess(S.pos[S.pos.length - 1].fen).move(S.ex.seq[S.step].m); // lance do plano na posição atual
  function push(san) {
    const g = new Chess(S.pos[S.pos.length - 1].fen), m = g.move(san);
    S.sans.push(san); S.pos.push({ fen: g.fen(), last: { from: m.from, to: m.to } }); S.at = S.pos.length - 1;
  }
  function renderBoard() {
    const cur = S.temp || S.pos[S.at], g = new Chess(cur ? cur.fen : undefined), last = cur && cur.last;
    const playing = S.state === 'play' && live() && !S.temp;
    const targets = new Set(S.sel && playing ? g.moves({ square: S.sel, verbose: true }).map(m => m.to) : []);
    const hint = playing && S.hint ? want() : null;
    boardEl.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const col = i % 8, row = i >> 3, f = S.flipped ? 7 - col : col, r = S.flipped ? row + 1 : 8 - row, sq = FILES[f] + r;
      const d = document.createElement('div');
      d.className = 'sq ' + ((f + r) % 2 ? 'light' : 'dark');
      d.dataset.sq = sq;
      if (last && (last.from === sq || last.to === sq)) d.classList.add('last');
      if (S.sel === sq) d.classList.add('sel');
      if (S.wrongSq === sq) d.classList.add('wrong');
      if (hint && hint.from === sq) d.classList.add('hintsq');
      const p = g.get(sq);
      if (p) {
        const s = document.createElement('span');
        s.className = 'pc ' + (p.color === 'w' ? 'pw' : 'pb');
        s.textContent = GLYPH[p.type] + '\uFE0E';
        d.appendChild(s);
      }
      if (targets.has(sq)) { const dot = document.createElement('i'); dot.className = 'dot ' + (p ? 'cap' : ''); d.appendChild(dot); }
      if (col === 0) d.insertAdjacentHTML('beforeend', `<b class="crd rk">${r}</b>`);
      if (row === 7) d.insertAdjacentHTML('beforeend', `<b class="crd fl">${FILES[f]}</b>`);
      boardEl.appendChild(d);
    }
    // ao rever, a seta mostra o próximo lance; na 2ª dica, o lance do plano
    let svg = '';
    if (!S.temp && S.at < S.sans.length) {
      const m = new Chess(cur.fen).move(S.sans[S.at]);
      svg = arrow(m.from, m.to, m.color === S.color ? '#3f8f5f' : '#4a7fb5');
    } else if (hint && S.hint > 1) svg = arrow(hint.from, hint.to, '#3f8f5f');
    arrowsEl.innerHTML = svg;
    $('mvolta').disabled = !canStep(-1);
    $('mavanca').disabled = !canStep(1);
  }

  // interação (clique ou arrastar)
  let drag = null;
  boardEl.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sq');
    if (S.view !== 'puzzle' || !el || S.state !== 'play') return;
    if (!live()) { S.at = S.pos.length - 1; render(); return; } // tocar no tabuleiro volta à posição atual
    const sq = el.dataset.sq, p = new Chess(S.pos[S.at].fen).get(sq);
    if (S.sel && S.sel !== sq && tryMove(S.sel, sq)) return;
    if (!p || p.color !== S.color) { S.sel = null; renderBoard(); return; }
    const again = S.sel === sq;
    S.sel = sq; renderBoard();
    const pc = boardEl.querySelector(`.sq[data-sq="${sq}"] .pc`);
    const size = el.getBoundingClientRect().width, ghost = pc.cloneNode(true);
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
    const at = document.elementFromPoint(e.clientX, e.clientY), sqEl = at && at.closest('#mboard .sq');
    if (d.moved && sqEl && sqEl.dataset.sq !== d.from && tryMove(d.from, sqEl.dataset.sq)) return;
    if (d.again && !d.moved) S.sel = null; // segundo clique na mesma peça: tira a seleção
    renderBoard();
  });
  boardEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; renderBoard(); } });

  // ---------- sessão ----------
  const pool = f => S.list.filter(e => !f || e[f.k] === f.v);
  const clean = e => PROG.done[e.id] && PROG.done[e.id].ok;
  function pickNext() {
    const all = pool(S.filter).filter(e => e !== S.ex), rnd = a => a[Math.floor(Math.random() * a.length)];
    if (!all.length) return S.ex;
    // os que tiveram erro voltam depois de alguns exercícios
    const due = all.filter(e => PROG.done[e.id] && !clean(e) && PROG.count - PROG.done[e.id].at >= 4);
    const oldest = a => a.sort((x, y) => PROG.done[x.id].at - PROG.done[y.id].at)[0];
    if (due.length) return oldest(due);
    const fresh = all.filter(e => !PROG.done[e.id]);
    if (fresh.length) return rnd(fresh);
    return oldest(all.filter(e => !clean(e))) || oldest(all);
  }
  // telas pequenas: tabuleiro no topo da tela, para o texto caber logo abaixo dele
  const small = matchMedia('(max-width:920px)');
  const showTop = () => { if (small.matches) scrollTo(0, 0); };
  const showBoard = () => { if (small.matches) status.parentElement.scrollIntoView(); else if (status.getBoundingClientRect().top < 0) scrollTo(0, 0); };
  const later = (fn, ms) => { clearTimeout(S.timer); S.timer = setTimeout(fn, ms); };
  function start(ex) {
    const g = new Chess();
    ex.g.split(' ').forEach(m => g.move(m));
    Object.assign(S, {
      view: 'puzzle', ex, state: 'intro', color: g.turn() === 'w' ? 'b' : 'w', sans: [], pos: [{ fen: g.fen(), last: null }], at: 0, step: 0,
      plans: ex.plans.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]),
      planBad: [], errs: ex.seq.map(() => 0), helps: 0, hint: 0, tookAlt: null, msg: null, sel: null, wrongSq: null, temp: null,
    });
    S.flipped = S.color === 'b';
    render();
    showBoard();
    later(() => { push(ex.seq[0].o); S.state = 'plan'; render(); }, 700);
  }
  function choosePlan(i) {
    const p = S.plans[i];
    if (!p.ok) { S.planBad.push(i); S.msg = { kind: 'bad', html: `✗ ${fig(p.w)} <b>Escolha outro plano.</b>` }; render(); showBoard(); return; }
    S.state = 'play'; S.at = S.pos.length - 1;
    S.msg = { kind: 'ok', html: `✓ ${fig(p.w)} <b>Agora jogue o primeiro lance desse plano.</b>` };
    render(); showBoard();
  }
  function tryMove(from, to) {
    const cur = S.pos[S.pos.length - 1], g = new Chess(cur.fen);
    const c = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!c.length) return false;
    const mv = c.find(m => !m.promotion || m.promotion === 'q'), q = S.ex.seq[S.step], main = want();
    const top = Math.max(...Object.values(q.ev)), cp = q.ev[uci(mv)];
    S.sel = null; S.hint = 0;
    if (uci(mv) === uci(main)) { played(null); return true; }
    g.move(mv.san);
    S.temp = { fen: g.fen(), last: { from: mv.from, to: mv.to } }; S.state = 'wait';
    if (win(top) - win(cp) <= OK_LOSS) { // outro lance bom: não conta como erro, e o plano segue pela linha principal
      S.msg = { kind: 'ok', html: `✓ <b>${fig(mv.san)}</b> também é bom. O plano principal segue com <b>${fig(q.m)}</b>.` };
      render();
      later(() => { S.temp = null; played(mv.san); }, 1500);
      return true;
    }
    S.errs[S.step]++; S.wrongSq = mv.to;
    S.msg = { kind: 'bad', html: `✗ <b>${fig(mv.san)}</b> não ajuda: sua posição cai de ${evalTxt(top)} para ${evalTxt(cp)}. <b>Tente outro lance.</b>` };
    render();
    later(() => { S.temp = null; S.wrongSq = null; S.state = 'play'; render(); }, 1300);
    return true;
  }
  // o lance do plano entra no tabuleiro; depois de um instante, o adversário responde
  function played(alt) {
    const q = S.ex.seq[S.step], end = S.step === S.ex.seq.length - 1;
    push(q.m); S.hint = 0;
    const why = `✓ ${alt ? `<b>${fig(alt)}</b> também é bom. O plano segue com ` : ''}<b>${fig(q.m)}</b>: ${fig(q.w)}${q.err ? ' <b>Você puniu uma imprecisão.</b>' : ''}`;
    if (end) { S.state = 'done'; S.msg = { kind: 'ok', html: why }; record(); render(); return; }
    S.state = 'wait'; S.msg = { kind: 'ok', html: why }; render();
    later(() => {
      const o = S.ex.seq[++S.step].o;
      push(o); S.state = 'play';
      S.msg = { kind: 'ok', html: `${why}<hr>O adversário jogou <b>${fig(o)}</b>. Sua vez.` };
      render();
    }, 1000);
  }
  const mistakes = () => S.errs.reduce((a, b) => a + b, 0);
  const perfect = () => !S.planBad.length && !mistakes() && !S.helps;
  function record() { PROG.count++; PROG.done[S.ex.id] = { ok: perfect(), at: PROG.count }; save(); }

  // ---------- painéis ----------
  const panel = $('mpanel'), status = $('mstatus');
  const on = (sel, fn) => panel.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b); });
  const colorName = c => c === 'w' ? 'Brancas' : 'Pretas';
  const bar = l => { const n = l.filter(clean).length; return `<span class="tc-prog"><span class="tbar"><i style="width:${n / l.length * 100}%"></i></span>${n} de ${l.length} sem erro</span>`; };
  const filterName = f => !f ? 'Todos os exercícios' : f.k === 'c' ? course(f.v).name : TAGS[f.v][0];
  const fenAt = e => { if (!e.fen) { const g = new Chess(); e.g.split(' ').forEach(m => g.move(m)); e.fen = g.fen(); } return e.fen; };
  const pic = e => thumb(fenAt(e), course(e.c).color === 'b');
  function renderHome() {
    status.textContent = 'Escolha por onde começar';
    if (!S.list) {
      panel.innerHTML = S.failed
        ? '<div class="panel"><h3>Treinar meio-jogo</h3><div class="tmsg bad">Não foi possível carregar os exercícios. Verifique a conexão.</div><div class="row"><button class="btn" id="mretry">Tentar de novo</button></div></div>'
        : '<div class="panel"><p class="muted">Carregando exercícios…</p></div>';
      on('#mretry', () => { S.failed = false; open(); });
      return;
    }
    const ids = [...new Set(S.list.map(e => e.c))], tags = Object.keys(TAGS).filter(t => S.list.some(e => e.th === t));
    panel.innerHTML = `<div class="panel"><h3>Treinar meio-jogo</h3>
      <p class="small">Cada exercício começa onde uma linha das suas aberturas termina. Primeiro você escolhe o plano, depois joga de 4 a 6 lances para executá-lo.</p>
      <p class="muted small">O adversário joga bem, mas não perfeito: às vezes ele erra, e cabe a você perceber.</p>
      <div style="margin:14px 0 4px">${bar(S.list)}</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="mgo">${PROG.count ? 'Continuar' : 'Começar'}</button></div>
      <h4 class="sec">Por abertura</h4>
      ${ids.map(id => { const l = pool({ k: 'c', v: id }), c = course(id); return `<button class="tcourse" data-f="c" data-v="${id}">${pic(l[0])}<span class="tc-txt"><span class="tc-name">${c.name} <small>de ${colorName(c.color)}</small></span><span class="tc-blurb">${plural(l.length, 'exercício')}</span>${bar(l)}</span></button>`; }).join('')}
      <h4 class="sec">Por tema</h4>
      <ul class="tlines">${tags.map(t => { const l = pool({ k: 'th', v: t }); return `<li><div><b>${TAGS[t][0]}</b><br><span class="muted small">${TAGS[t][1]}</span></div><div class="tl-btns"><button class="btn sm" data-f="th" data-v="${t}" aria-label="Treinar ${TAGS[t][0]}">${l.filter(clean).length}/${l.length} · Treinar</button></div></li>`; }).join('')}</ul>
      ${PROG.count ? '<button class="linkbtn" id="mreset">Zerar progresso</button>' : ''}</div>`;
    on('#mgo', () => { S.filter = null; start(pickNext()); });
    on('[data-f]', b => { S.filter = { k: b.dataset.f, v: b.dataset.v }; S.view = 'list'; render(); showTop(); });
    on('#mreset', b => { // dois cliques em vez de confirm(), que é bloqueado em páginas incorporadas
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar seu progresso'; return; }
      PROG.done = {}; PROG.count = 0; save(); render();
    });
  }
  function renderList() {
    const l = pool(S.filter), f = S.filter;
    status.textContent = filterName(f);
    // o título entrega o plano: só aparece depois que o exercício foi feito
    panel.innerHTML = `<div class="panel"><button class="linkbtn" id="mback">${BACK}Meio-jogo</button>
      <h3 style="margin-top:6px">${filterName(f)}</h3>${f.k === 'th' ? `<p class="small">${TAGS[f.v][1]}</p>` : ''}
      ${bar(l)}
      <div class="row" style="margin:14px 0 10px"><button class="btn primary" id="mgo">${l.some(e => PROG.done[e.id]) ? 'Continuar' : 'Começar'}</button></div>
      ${l.map(e => { const d = PROG.done[e.id]; return `<button class="tcourse mg" data-ex="${e.id}">${pic(e)}<span class="tc-txt"><span class="tc-name">${d ? e.t : f.k === 'c' ? lineName(e) : course(e.c).name}</span><span class="tc-blurb">${d ? `${f.k === 'c' ? '' : course(e.c).name + ' · '}${lineName(e)}` : f.k === 'c' ? 'Qual é o plano aqui?' : lineName(e)}</span>${d ? `<span class="tbadge ${d.ok ? 'm' : 'n'}" style="margin:0">${d.ok ? 'Sem erro' : 'Refazer'}</span>` : ''}</span></button>`; }).join('')}</div>`;
    on('#mback', () => { S.view = 'home'; S.filter = null; render(); showTop(); });
    on('#mgo', () => start(pickNext()));
    on('[data-ex]', b => start(S.list.find(e => e.id === b.dataset.ex)));
  }
  function movesHtml() {
    const n0 = +S.pos[0].fen.split(' ')[5];
    return S.ex.seq.map((q, i) => {
      const nO = n0 + i, mine = S.color === 'w' ? `${nO + 1}. ` : `${nO}… `, his = S.color === 'w' ? `${nO}… ` : `${nO}. `;
      const cur = k => S.at === k ? 'cur' : '';
      return `<li><div class="pl"><button class="pl-mv ${cur(2 * i + 1)}" data-at="${2 * i + 1}">${his}${fig(q.o)}${q.err ? '?' : ''}</button> <button class="pl-mv ${cur(2 * i + 2)}" data-at="${2 * i + 2}">${mine}${fig(q.m)}</button>${S.errs[i] ? `<span class="tbadge n">${plural(S.errs[i], 'erro')}</span>` : ''}</div>
        ${q.err ? `<p class="mg-err"><b>Imprecisão do adversário.</b> ${fig(q.err)}</p>` : ''}<p>${fig(q.w)}</p></li>`;
    }).join('');
  }
  function renderPuzzle() {
    const e = S.ex, c = course(e.c), done = S.state === 'done', total = e.seq.length;
    const head = `<div class="thead"><button class="linkbtn" id="mexit">${BACK}${S.filter ? filterName(S.filter) : 'Meio-jogo'}</button>${S.filter && S.filter.k === 'c' ? '' : `<span class="tbadge n">${c.name}</span>`}</div>`;
    const review = !live() && !S.temp;
    if (!done) {
      const planning = S.state === 'plan' || S.state === 'intro';
      status.textContent = S.state === 'intro' ? 'O adversário vai jogar…' : review ? 'Vendo uma posição anterior' : S.state === 'plan' ? `Qual é o plano? · você joga de ${colorName(S.color)}` : S.state === 'wait' ? (S.wrongSq ? 'Esse não é o lance' : 'O adversário está pensando…') : `Sua vez · lance ${S.step + 1} de ${total}`;
      const h = S.hint && S.state === 'play' ? want() : null;
      const hint = h ? `<div class="tmsg learn" style="margin-top:8px">${S.hint > 1 ? `O lance é <b>${fig(h.san)}</b>.` : `Dica: jogue com <b>${PIECE[h.piece]} de ${h.from}</b>.`}</div>` : '';
      const ask = S.state === 'intro' ? 'A abertura acabou. Observe o lance do adversário.' : `Depois de <b>${fig(e.seq[0].o)}</b>, qual é o seu plano?`;
      panel.innerHTML = `<div class="panel tsess">${head}
        <h3 class="tlname">${planning ? 'Qual é o plano aqui?' : fig(e.plans.find(p => p.ok).t)}</h3>
        <div class="tmsg ${S.msg ? S.msg.kind : 'info'}" role="status">${S.msg ? S.msg.html : ask}</div>${hint}
        ${S.state === 'plan' ? `<div class="row mplans">${S.plans.map((p, i) => `<button class="mplan" data-plan="${i}" ${S.planBad.includes(i) ? 'disabled' : ''}>${fig(p.t)}</button>`).join('')}</div>` : ''}
        ${planning ? '' : `<div class="row" style="margin-top:12px"><button class="btn sm" id="mhint" ${S.state === 'play' && !review && S.hint < 2 ? '' : 'disabled'}>${S.hint ? 'Mostrar o lance' : 'Dica'}</button></div>
        <div class="tprog" style="margin:14px 0 0"><span class="tbar"><i style="width:${S.sans.filter((_, i) => i % 2).length / total * 100}%"></i></span><span class="muted small">${S.sans.filter((_, i) => i % 2).length} de ${total} lances</span></div>`}
        <p class="muted small" style="margin-bottom:0">Posição da linha ${fig(lineName(e))}.</p></div>`;
      on('[data-plan]', b => choosePlan(+b.dataset.plan));
      on('#mhint', () => { S.helps++; S.hint++; S.sel = null; render(); });
    } else {
      status.textContent = live() ? 'Exercício concluído' : 'Vendo o exercício no tabuleiro';
      const m = mistakes(), res = perfect() ? 'Plano e lances certos, sem ajuda.'
        : `${S.planBad.length ? 'O plano saiu na ' + (S.planBad.length + 1) + 'ª tentativa. ' : 'Plano certo de primeira. '}${m ? plural(m, 'lance') + ' errado' + (m === 1 ? '' : 's') : 'Nenhum lance errado'}${S.helps ? `, ${plural(S.helps, 'dica')}` : ''}. Este exercício volta mais tarde.`;
      panel.innerHTML = `<div class="panel tsess">${head}
        <h3 class="tlname">${e.t}</h3>
        <div class="tdone" role="status"><h4>${perfect() ? 'Plano executado' : 'Exercício concluído'}</h4><p class="small">${S.msg.html}</p></div>
        <div class="row"><button class="btn primary" id="mnext">Próximo exercício</button><button class="btn" id="magain">Repetir</button><button class="btn" id="mbot">Continuar contra o bot</button></div>
        <p class="small">${res}</p>
        <h4 class="sec">O que ficou</h4><p>${fig(e.end)}</p>
        <h4 class="sec">O plano, lance a lance</h4>
        <ol class="mg-moves">${movesHtml()}</ol>
        <p class="muted small">Clique num lance para ver no tabuleiro, ou use Voltar e Avançar. Tema: ${TAGS[e.th][0].toLowerCase()}. Posição da linha ${fig(lineName(e))}.</p></div>`;
      on('#mnext', () => start(pickNext()));
      on('#magain', () => start(e));
      on('[data-at]', b => { S.at = +b.dataset.at; render(); });
      on('#mbot', () => {
        if (!window.__app || !window.__app.openBotDialog) return;
        window.__trainer.setMode('play');
        window.__app.openBotDialog({ sans: e.g.split(' ').concat(S.sans), color: S.color, name: e.t });
      });
    }
    on('#mexit', leave);
  }
  function leave() {
    clearTimeout(S.timer);
    Object.assign(S, { view: S.filter ? 'list' : 'home', state: 'idle', ex: null, sans: [], pos: [], at: 0, temp: null, sel: null, wrongSq: null, flipped: false });
    render(); showTop();
  }
  function canStep(d) {
    if (S.view !== 'puzzle' || !['plan', 'play', 'done'].includes(S.state)) return false;
    return S.at + d >= 0 && S.at + d < S.pos.length;
  }
  function step(d) { if (canStep(d)) { S.at += d; S.sel = null; render(); } }
  function render() {
    renderBoard();
    $('middle').classList.toggle('tlist', S.view !== 'puzzle');
    $('middle').classList.toggle('mplanning', S.state === 'intro' || S.state === 'plan');
    $('mleave').hidden = S.view !== 'puzzle';
    if (S.view === 'home') renderHome(); else if (S.view === 'list') renderList(); else renderPuzzle();
  }
  function open() { render(); if (!S.list) load().then(() => { if (S.view === 'home') render(); }, () => render()); }
  $('mleave').onclick = leave;
  $('mvolta').onclick = () => step(-1);
  $('mavanca').onclick = () => step(1);
  $('mflip').onclick = () => { S.flipped = !S.flipped; renderBoard(); };
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('mode-middle') || S.view !== 'puzzle') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  document.addEventListener('modechange', e => { if (e.detail === 'middle') open(); });
  // usado pelo treino de aberturas: exercício que começa no fim de uma linha
  const find = (c, l) => load().then(d => d.find(e => e.c === c && e.l === l));
  window.__middle = { S, start, find, go: ex => { window.__trainer.setMode('middle'); S.filter = { k: 'c', v: ex.c }; start(ex); } };
}
