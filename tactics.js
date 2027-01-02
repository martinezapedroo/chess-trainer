import { Chess } from './chess.js';
import { thumb } from './theme.js?v=10';
// ===================== Treino de táticas (exercícios por tema) =====================
// Para adicionar um tema: gere um JSON no mesmo formato e acrescente um item aqui.
const THEMES = [
  {
    id: 'tensao-peoes', name: 'Tensão de peões', file: 'tactics-tensao-peoes.json?v=2',
    blurb: 'O adversário oferece uma troca de peões. Capturar, avançar ou ignorar?',
    thumb: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR',
  },
];
{
  const BACK = '<svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>';
  const FILES = 'abcdefgh';
  const GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  const FIG = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658' };
  const DEC = {
    c: { name: 'Capturar', past: 'capturou com o peão', inf: 'capturar com o peão' },
    a: { name: 'Avançar', past: 'avançou o peão', inf: 'avançar o peão e deixar a captura de lado' },
    i: { name: 'Ignorar', past: 'ignorou a troca', inf: 'ignorar a troca e jogar outra coisa' },
  };
  const PHASES = { todas: 'Todas', abertura: 'Abertura', meio: 'Meio-jogo', final: 'Final', minhas: 'Suas aberturas' };
  const COURSES = { kg: 'Gambito do Rei', qg: 'Gambito da Dama', petroff: 'Defesa Petroff', 'quatro-cavalos': 'Quatro Cavalos' };
  const LEVELS = { 1: 'Fácil', 2: 'Médio', 3: 'Difícil' };
  const $ = id => document.getElementById(id);
  const fig = s => String(s).replace(/(^|[^A-Za-z])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g, (m, a, p) => `${a}<span class="fig">${FIG[p]}\uFE0E</span>`)
    .replace(/=([QRBN])/g, (m, p) => `=<span class="fig">${FIG[p]}\uFE0E</span>`);
  // chance de pontuar (0 a 1) a partir da avaliação em centipeões
  const win = cp => 1 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp))));
  const OK_LOSS = 0.04;
  const evalTxt = cp => Math.abs(cp) > 9000 ? (cp > 0 ? 'mate' : 'leva mate') : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',');

  // ---------- progresso (só neste navegador) ----------
  const PKEY = 'xadrez-taticas-v1';
  let PROG = {};
  try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { PROG = {}; }
  const save = () => { try { localStorage.setItem(PKEY, JSON.stringify(PROG)); } catch (e) {} document.dispatchEvent(new Event('datasaved')); };
  document.addEventListener('dataloaded', () => {
    try { PROG = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { return; }
    if (document.body.classList.contains('mode-tactics') && S.view !== 'puzzle') render();
  });
  // done[id] = { ok: acertou de primeira na última vez, at: nº do exercício em que apareceu }
  // cat[decisão certa] = { n, ok }; wrong[decisão escolhida ao errar a decisão] = vezes
  const prog = () => {
    const p = PROG[S.theme.id] = PROG[S.theme.id] || {};
    p.done = p.done || {}; p.count = p.count || 0; p.cat = p.cat || {}; p.wrong = p.wrong || {};
    return p;
  };

  // ---------- estado ----------
  const S = {
    view: 'themes',    // themes | home | puzzle
    theme: null, list: null, phase: 'todas',
    pz: null, g: null, color: 'w',
    state: 'idle',     // intro | play | wait | solved
    first: true, hint: 0, tried: null, msg: null,
    sel: null, last: null, wrongSq: null, flipped: false, timer: null,
    line: null,        // linha em exibição: { k, sans, pos }; pos -1 = antes da oferta do adversário
    reply: null,       // resposta do adversário ao lance errado, mostrada com seta: { from, to }
    peek: false,       // antes de resolver: vendo a posição anterior à oferta
  };

  // ---------- tabuleiro ----------
  const boardEl = $('pboard'), arrowsEl = $('parrows');
  const xy = sq => { const f = FILES.indexOf(sq[0]), r = +sq[1]; return [(S.flipped ? 7 - f : f) + 0.5, (S.flipped ? r - 1 : 8 - r) + 0.5]; };
  function arrow(from, to, color) {
    const [x1, y1] = xy(from), [x2, y2] = xy(to), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const ex = x2 - ux * 0.42, ey = y2 - uy * 0.42;
    return `<g opacity="0.85"><line x1="${x1 + ux * 0.25}" y1="${y1 + uy * 0.25}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="0.2" stroke-linecap="round"/><polygon points="${x2 - ux * 0.08},${y2 - uy * 0.08} ${ex - uy * 0.26},${ey + ux * 0.26} ${ex + uy * 0.26},${ey - ux * 0.26}" fill="${color}"/></g>`;
  }
  const uci = m => m.from + m.to + (m.promotion || '');
  function renderBoard() {
    const g = S.peek ? new Chess(S.pz.fen) : S.g || new Chess(), last = S.peek ? null : S.last;
    const targets = new Set(S.sel ? g.moves({ square: S.sel, verbose: true }).map(m => m.to) : []);
    const best = S.pz && S.pz.lines[S.pz.cat].uci;
    boardEl.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const col = i % 8, row = i >> 3, f = S.flipped ? 7 - col : col, r = S.flipped ? row + 1 : 8 - row, sq = FILES[f] + r;
      const d = document.createElement('div');
      d.className = 'sq ' + ((f + r) % 2 ? 'light' : 'dark');
      d.dataset.sq = sq;
      if (last && (last.from === sq || last.to === sq)) d.classList.add('last');
      if (S.sel === sq) d.classList.add('sel');
      if (S.wrongSq === sq) d.classList.add('wrong');
      if (S.state === 'play' && !S.peek && S.hint && best.slice(0, 2) === sq) d.classList.add('hintsq');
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
    // ao rever, a seta mostra o próximo lance
    let svg = '';
    if (S.peek || S.line && S.line.pos < 0) svg = arrow(S.pz.last.slice(0, 2), S.pz.last.slice(2, 4), '#4a7fb5');
    else if (S.line && S.line.pos < S.line.sans.length) {
      const m = new Chess(g.fen()).move(S.line.sans[S.line.pos]);
      svg = arrow(m.from, m.to, m.color === S.color ? '#3f8f5f' : '#4a7fb5');
    }
    if (S.state === 'wait' && S.reply) svg = arrow(S.reply.from, S.reply.to, '#b5443a');
    arrowsEl.innerHTML = svg;
    $('pvolta').disabled = !canStep(-1);
    $('pavanca').disabled = !canStep(1);
  }

  // interação (clique ou arrastar)
  let drag = null;
  boardEl.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sq');
    if (S.peek) { step(1); return; } // tocar no tabuleiro volta à posição atual
    if (!el || S.state !== 'play' || S.view !== 'puzzle') return;
    const sq = el.dataset.sq, p = S.g.get(sq);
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
    const at = document.elementFromPoint(e.clientX, e.clientY), sqEl = at && at.closest('#pboard .sq');
    if (d.moved && sqEl && sqEl.dataset.sq !== d.from && tryMove(d.from, sqEl.dataset.sq)) return;
    if (d.again && !d.moved) S.sel = null; // segundo clique na mesma peça: tira a seleção
    renderBoard();
  });
  boardEl.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; renderBoard(); } });

  // ---------- sessão ----------
  const pool = () => S.list.filter(p => S.phase === 'todas' || (S.phase === 'minhas' ? p.course : p.phase === S.phase));
  function pickNext() {
    const P = prog(), all = pool().filter(p => p !== S.pz);
    const rnd = a => a[Math.floor(Math.random() * a.length)];
    // errados voltam depois de alguns exercícios
    const due = all.filter(p => P.done[p.id] && !P.done[p.id].ok && P.count - P.done[p.id].at >= 5);
    if (due.length) return due.sort((a, b) => P.done[a.id].at - P.done[b.id].at)[0];
    // novos: do mais fácil ao mais difícil, sorteando a decisão para não criar padrão
    const fresh = all.filter(p => !P.done[p.id]);
    if (fresh.length) {
      const lvl = Math.min(...fresh.map(p => p.lvl)), same = fresh.filter(p => p.lvl === lvl);
      const cat = rnd([...new Set(same.map(p => p.cat))]);
      return rnd(same.filter(p => p.cat === cat));
    }
    return all.sort((a, b) => P.done[a.id].at - P.done[b.id].at)[0] || S.pz;
  }
  function resetPos() { S.g = new Chess(S.pz.fen); S.last = S.g.move(S.pz.last); S.sel = null; S.wrongSq = null; S.line = null; S.reply = null; }
  // telas pequenas: tabuleiro no topo da tela, para o texto caber logo abaixo dele
  const small = matchMedia('(max-width:920px)');
  const showTop = () => { if (small.matches) scrollTo(0, 0); };
  function start(pz) {
    clearTimeout(S.timer);
    Object.assign(S, { view: 'puzzle', pz, first: true, hint: 0, tried: null, msg: null, line: null, peek: false, sel: null, last: null, wrongSq: null, reply: null, state: 'intro' });
    S.g = new Chess(pz.fen);
    S.color = S.g.turn() === 'w' ? 'b' : 'w';
    S.flipped = S.color === 'b';
    render();
    if (small.matches) status.parentElement.scrollIntoView();
    S.timer = setTimeout(() => { resetPos(); S.state = 'play'; render(); }, 600);
  }
  // decisão que um lance representa nesta posição
  function decision(m) {
    if (m.piece === 'p' && m.captured === 'p') return 'c';
    if (m.piece === 'p' && !m.captured && S.pz.fronts.includes(m.from)) return 'a';
    return 'i';
  }
  function record(ok, dec) {
    if (!S.first) return;
    S.first = false;
    const P = prog(), k = S.pz.cat, c = P.cat[k] = P.cat[k] || { n: 0, ok: 0 };
    P.count++; c.n++; if (ok) c.ok++;
    if (dec && dec !== k) P.wrong[dec] = (P.wrong[dec] || 0) + 1;
    P.done[S.pz.id] = { ok, at: P.count };
    save();
  }
  // o que o adversário faz depois de um lance errado
  const YOURS = { p: 'seu peão', n: 'seu cavalo', b: 'seu bispo', r: 'sua torre', q: 'sua dama' };
  function punish(mv) {
    const san = S.pz.replies && S.pz.replies[uci(mv)];
    if (!san) return null;
    const g = new Chess(S.g.fen()), m = g.move(san), chk = g.isCheckmate() ? ', mate' : g.isCheck() ? ', com xeque' : '';
    const text = m.captured && m.to === mv.to ? `Ele captura ${YOURS[m.captured]}: <b>${fig(san)}</b>${chk}.`
      : m.captured ? `Ele responde <b>${fig(san)}</b> e captura ${YOURS[m.captured]}${chk}.` : `Ele responde <b>${fig(san)}</b>${chk}.`;
    return { from: m.from, to: m.to, text };
  }
  function tryMove(from, to) {
    const c = S.g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!c.length) return false;
    const mv = c.find(m => !m.promotion || m.promotion === 'q');
    const pz = S.pz, top = Math.max(...Object.values(pz.evals)), cp = pz.evals[uci(mv)];
    const dec = decision(mv), isBest = uci(mv) === pz.lines[pz.cat].uci;
    const ok = isBest || (dec === pz.cat && win(top) - win(cp) <= OK_LOSS);
    S.sel = null; S.last = S.g.move(mv.san);
    if (ok) {
      record(true, dec);
      S.state = 'solved'; S.tried = { san: mv.san, dec, best: isBest };
      S.msg = { kind: 'ok', html: `✓ <b>${fig(mv.san)}</b>: ${isBest ? 'o melhor lance.' : `também é bom. O preferido do Stockfish é <b>${fig(pz.lines[pz.cat].pv[0])}</b>.`}` };
      render();
      return true;
    }
    record(false, dec);
    S.wrongSq = mv.to; S.state = 'wait';
    // tomar com uma peça o peão oferecido não é nem captura de peão por peão nem ignorar
    const pieceTook = mv.piece !== 'p' && mv.to === pz.last.slice(2, 4) && mv.captured;
    const line = Object.values(pz.lines).find(l => l.uci === uci(mv)), drop = `A avaliação cai de ${evalTxt(top)} para ${evalTxt(cp)}.`;
    S.reply = punish(mv);
    const why = line ? fig(line.why) : `${S.reply ? S.reply.text + ' ' : ''}${drop}`;
    S.msg = dec === pz.cat && !pieceTook
      ? { kind: 'warn', html: `<b>Decisão certa</b> (${DEC[dec].inf}), mas <b>${fig(mv.san)}</b> não é o lance. ${why} Procure outro.` }
      : { kind: 'bad', html: `✗ <b>${fig(mv.san)}</b>: você ${pieceTook ? 'capturou com uma peça' : DEC[dec].past}. ${why} Tente de novo.` };
    render();
    S.timer = setTimeout(() => { resetPos(); S.state = 'play'; render(); }, S.reply ? 1800 : 1100);
    return true;
  }
  function reveal() {
    S.peek = false;
    record(false, null);
    resetPos();
    S.last = S.g.move(S.pz.lines[S.pz.cat].pv[0]);
    S.state = 'solved'; S.tried = null;
    S.msg = { kind: 'info', html: `A solução era <b>${fig(S.pz.lines[S.pz.cat].pv[0])}</b>.` };
    render();
  }
  function showLine(k, pos) {
    const sans = S.pz.lines[k].pv;
    resetPos();
    if (pos < 0) { S.g = new Chess(S.pz.fen); S.last = null; }
    for (let i = 0; i < pos; i++) S.last = S.g.move(sans[i]);
    S.line = { k, sans, pos };
    render();
  }

  // ---------- painéis ----------
  const panel = $('ppanel'), status = $('pstatus');
  const on = (sel, fn) => panel.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b); });
  const colorName = c => c === 'w' ? 'Brancas' : 'Pretas';
  function lineHtml(k, start) {
    let n = +start.split(' ')[5], turn = start.split(' ')[1], out = '';
    S.pz.lines[k].pv.forEach((san, i) => {
      const num = turn === 'w' ? n + '. ' : i === 0 ? n + '… ' : '';
      out += `<button class="pl-mv ${S.line && S.line.k === k && S.line.pos === i + 1 ? 'cur' : ''}" data-k="${k}" data-pos="${i + 1}">${num}${fig(san)}</button> `;
      if (turn === 'b') n++;
      turn = turn === 'w' ? 'b' : 'w';
    });
    return out;
  }
  function renderThemes() {
    status.textContent = 'Escolha um tema para treinar';
    panel.innerHTML = `<div class="panel"><h3>Treinar táticas</h3><p class="muted small">Cada tema trabalha uma decisão específica com posições para resolver no tabuleiro.</p>
      ${THEMES.map((t, i) => `<button class="tcourse" data-t="${i}">${thumb(t.thumb)}<span class="tc-txt"><span class="tc-name">${t.name}</span><span class="tc-blurb">${t.blurb}</span></span></button>`).join('')}</div>`;
    on('[data-t]', b => openTheme(THEMES[+b.dataset.t]));
  }
  function openTheme(t) {
    S.theme = t; S.view = 'home'; S.g = new Chess(); S.last = null; S.pz = null; S.list = null;
    render();
    t.data = t.data || fetch(t.file).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    t.data.then(d => { if (S.theme === t) { S.list = d; render(); } })
      .catch(() => { t.data = null; if (S.theme === t) panel.innerHTML = `<div class="panel"><h3>${t.name}</h3><div class="tmsg bad">Não foi possível carregar os exercícios. Verifique a conexão.</div><div class="row"><button class="btn" id="pretry">Tentar de novo</button></div></div>`; on('#pretry', () => openTheme(t)); });
  }
  function statsHtml() {
    const P = prog();
    if (!P.count) return '';
    const w = Object.entries(P.wrong).sort((a, b) => b[1] - a[1]), total = w.reduce((s, x) => s + x[1], 0);
    const tip = total >= 4 && w[0][1] / total >= 0.5
      ? `<p class="small">Quando você erra a decisão, o mais comum é <b>${DEC[w[0][0]].inf}</b> (${w[0][1]} de ${total} vezes).</p>` : '';
    return `<h4 class="sec">Seu desempenho</h4><p class="muted small">Acertos na primeira tentativa, pela decisão que a posição pedia.</p>
      ${Object.keys(DEC).map(k => { const c = P.cat[k] || { n: 0, ok: 0 }; return `<div class="pst"><span>${DEC[k].name}</span><span class="tbar"><i style="width:${c.n ? c.ok / c.n * 100 : 0}%"></i></span><span class="muted small">${c.n ? `${c.ok} de ${c.n}` : 'ainda não'}</span></div>`; }).join('')}
      ${tip}<button class="linkbtn" id="preset">Zerar progresso</button>`;
  }
  function renderHome() {
    status.textContent = S.theme.name;
    if (!S.list) { panel.innerHTML = '<div class="panel"><p class="muted">Carregando exercícios…</p></div>'; return; }
    const P = prog(), list = pool(), solved = list.filter(p => P.done[p.id] && P.done[p.id].ok).length;
    panel.innerHTML = `<div class="panel"><button class="linkbtn" id="pback">${BACK}Táticas</button>
      <h3 style="margin-top:6px">${S.theme.name}</h3>
      <p class="small">O adversário acaba de jogar um peão que você pode capturar com o seu. Encontre o melhor lance. A resposta sempre é uma destas decisões:</p>
      <ul class="pdec"><li><b>Capturar</b> o peão com o seu peão.</li><li><b>Avançar</b> o peão que podia capturar.</li><li><b>Ignorar</b> a troca e jogar outra coisa.</li></ul>
      <div class="pphase" role="group" aria-label="Fase da partida">${Object.entries(PHASES).map(([k, n]) => `<button class="btn sm ${S.phase === k ? 'primary' : ''}" aria-pressed="${S.phase === k}" data-ph="${k}">${n}</button>`).join('')}</div>
      <div class="tc-prog"><span class="tbar"><i style="width:${solved / list.length * 100}%"></i></span>${solved} de ${list.length} resolvidos de primeira</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="pgo">${P.count ? 'Continuar' : 'Começar'}</button></div>
      <details class="check"><summary>Como decidir numa partida</summary><ol>
        <li><b>Se eu capturar, quem retoma?</b> Se ninguém retoma bem, você ganhou um peão. Se a retomada coloca uma peça dele numa casa melhor ou abre uma coluna para a torre dele, a captura ajuda o adversário.</li>
        <li><b>Se eu ignorar, o que ele ameaça?</b> Veja se a captura dele ganha algo. Se não ganha, você não precisa resolver a tensão agora.</li>
        <li><b>Se eu avançar, ataco alguma peça?</b> Avançar costuma valer quando ganha tempo, cria um peão passado ou tira espaço. Confira se o peão não fica fraco.</li>
        <li><b>Tenho algo mais forte?</b> Xeques, capturas de peças e ameaças maiores vêm antes da troca de peões.</li></ol></details>
      ${statsHtml()}</div>`;
    on('#pback', () => { S.view = 'themes'; S.theme = null; render(); showTop(); });
    on('[data-ph]', b => { S.phase = b.dataset.ph; render(); });
    on('#pgo', () => start(pickNext()));
    on('#preset', b => { // dois cliques em vez de confirm(), que é bloqueado em páginas incorporadas
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Clique de novo para apagar seu progresso'; return; }
      delete PROG[S.theme.id]; save(); render();
    });
  }
  // 1ª dica: a peça; 2ª dica: a decisão
  const PIECE = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
  function hintPiece(pz) {
    const g = new Chess(pz.fen), from = pz.lines[pz.cat].uci.slice(0, 2);
    g.move(pz.last);
    return `${PIECE[g.get(from).type]} de ${from}`;
  }
  function renderPuzzle() {
    const pz = S.pz, head = `<div class="thead"><button class="linkbtn" id="pexit">${BACK}${S.theme.name}</button><span class="tbadge n">${pz.course ? COURSES[pz.course] : PHASES[pz.phase]}</span><span class="tbadge n">${LEVELS[pz.lvl]}</span></div>`;
    if (S.state !== 'solved') {
      status.textContent = S.state === 'intro' ? 'O adversário vai jogar…' : S.peek ? 'Vendo a posição antes do lance do adversário' : `Sua vez · você joga de ${colorName(S.color)}`;
      const hint = S.hint ? `<div class="tmsg learn" style="margin-top:8px">Dica: jogue com <b>${hintPiece(pz)}</b>, a peça destacada no tabuleiro.${S.hint > 1 ? ` A melhor decisão aqui é <b>${DEC[pz.cat].inf}</b>.` : ''}</div>` : '';
      panel.innerHTML = `<div class="panel tsess">${head}
        <h3 class="tlname">Capturar, avançar ou ignorar?</h3>
        <div class="tmsg ${S.msg ? S.msg.kind : 'info'}" role="status">${S.msg ? S.msg.html : `O adversário ${S.state === 'intro' ? 'vai oferecer' : `jogou <b>${fig(pz.lastSan)}</b> e oferece`} uma troca de peões. Jogue o melhor lance no tabuleiro.`}</div>${hint}
        <div class="row" style="margin-top:12px"><button class="btn sm" id="phint" ${S.state === 'play' && S.hint < 2 ? '' : 'disabled'}>${S.hint ? 'Mais uma dica' : 'Dica'}</button><button class="btn sm" id="psol" ${S.state === 'play' ? '' : 'disabled'}>Ver solução</button></div></div>`;
      on('#phint', () => { record(false, null); S.hint++; S.peek = false; render(); });
      on('#psol', reveal);
    } else {
      status.textContent = S.line ? 'Vendo a linha no tabuleiro' : 'Exercício resolvido';
      const g0 = new Chess(pz.fen); g0.move(pz.last);
      const keys = Object.keys(pz.lines).sort((a, b) => (b === pz.cat) - (a === pz.cat) || pz.lines[b].cp - pz.lines[a].cp);
      panel.innerHTML = `<div class="panel tsess">${head}
        <h3 class="tlname">A decisão: ${DEC[pz.cat].name.toLowerCase()}</h3>
        <div class="tmsg ${S.msg.kind}" role="status">${S.msg.html}${pz.lesson ? `<p class="plesson"><b>${pz.motif}.</b> ${fig(pz.lesson)}</p>` : ''}</div>
        <div class="row" style="margin:12px 0"><button class="btn primary" id="pnext">Próximo exercício</button><button class="btn" id="pagain">Repetir</button></div>
        <h4 class="sec">Comparando as opções</h4>
        ${keys.map(k => `<div class="popt ${k === pz.cat ? 'best' : ''}"><div class="popt-h"><b>${DEC[k].name}</b><span class="ls ${pz.lines[k].cp < 0 ? 'neg' : 'pos'}" title="Avaliação do Stockfish do seu ponto de vista">${evalTxt(pz.lines[k].cp)}</span></div>
          <p>${fig(pz.lines[k].why)}</p><div class="pl">${lineHtml(k, g0.fen())}</div></div>`).join('')}
        <p class="muted small">Clique num lance para ver no tabuleiro, ou use Voltar e Avançar. A avaliação é do seu ponto de vista: +1,0 equivale a um peão de vantagem.</p></div>`;
      on('#pnext', () => start(pickNext()));
      on('#pagain', () => start(pz));
      on('.pl-mv', b => showLine(b.dataset.k, +b.dataset.pos));
    }
    on('#pexit', () => { clearTimeout(S.timer); S.view = 'home'; S.state = 'idle'; S.pz = null; S.line = null; S.peek = false; S.flipped = false; S.sel = null; S.wrongSq = null; S.g = new Chess(); S.last = null; render(); showTop(); });
  }
  // voltar e avançar: antes de resolver, só a oferta do adversário; depois, a linha escolhida
  const linePos = () => S.line ? S.line.pos : 1;
  function canStep(d) {
    if (S.view !== 'puzzle') return false;
    if (S.state === 'play') return d < 0 ? !S.peek : S.peek;
    if (S.state === 'wait') return d < 0; // desfaz o lance errado sem esperar
    if (S.state !== 'solved') return false;
    const to = linePos() + d;
    return to >= -1 && to <= S.pz.lines[S.line ? S.line.k : S.pz.cat].pv.length;
  }
  function step(d) {
    if (!canStep(d)) return;
    if (S.state === 'wait') { clearTimeout(S.timer); resetPos(); S.state = 'play'; render(); return; }
    if (S.state === 'play') { S.peek = d < 0; S.sel = null; render(); return; }
    // quem acertou com outro lance bom vê primeiro o lance da linha principal
    showLine(S.line ? S.line.k : S.pz.cat, !S.line && d > 0 && S.tried && !S.tried.best ? 1 : linePos() + d);
  }
  function render() {
    renderBoard();
    $('tactics').classList.toggle('tlist', S.view !== 'puzzle');
    $('pleave').hidden = S.view !== 'puzzle';
    if (S.view === 'themes') renderThemes(); else if (S.view === 'home') renderHome(); else renderPuzzle();
  }
  $('pleave').onclick = () => $('pexit').click();
  $('pvolta').onclick = () => step(-1);
  $('pavanca').onclick = () => step(1);
  $('pflip').onclick = () => { S.flipped = !S.flipped; renderBoard(); };
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('mode-tactics') || S.view !== 'puzzle') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  document.addEventListener('modechange', e => { if (e.detail === 'tactics') render(); });
  window.__tactics = { S, start, THEMES };
}
