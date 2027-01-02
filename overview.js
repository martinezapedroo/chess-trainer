// Tela do relatório geral (aba Minhas partidas). As contas ficam em stats.js.
import * as St from './stats.js?v=2';
import { openingCheck } from './diagnose.js?v=3';
import { TR_COURSES } from './courses.js?v=4';

const SUBS = {
  garfo: ['Ataque duplo (garfo)', 'Uma peça ataca duas ao mesmo tempo.'],
  cravada: ['Cravada', 'A peça não pode sair sem expor outra atrás dela.'],
  descoberto: ['Ataque descoberto', 'Uma peça sai e abre o ataque de outra.'],
  espeto: ['Espeto', 'A peça da frente sai e a de trás cai.'],
  fileira: ['Mate na última fileira', 'O rei fica preso atrás dos próprios peões.'],
  solta: ['Peça solta', 'Peça deixada onde o adversário captura com lucro.'],
  gratis: ['Captura grátis', 'Peça do adversário que dava para tomar.'],
  matep: ['Mate que passou', 'Havia mate em 1 ou 2 lances.'],
};
const kindOf = e => (e.cat === 'solta' || e.cat === 'gratis' ? e.cat : e.cat === 'mate' && e.sub === 'perdido' ? 'matep' : SUBS[e.sub] ? e.sub : null);
const PACE = { rapid: 'Rápidas', blitz: 'Blitz', bullet: 'Bullet', bot: 'Contra o bot', outro: 'Sem ritmo informado' };
const nf = (x, d = 0) => x.toFixed(d).replace('.', ',');
const pc = x => `${Math.round(x)}%`;
const dm = d => d.replace(/^(\d{4})\.(\d\d)\.(\d\d).*/, '$3/$2/$1');
const secs = s => (s < 10 ? nf(s, 1) : Math.round(s)) + ' s';

// dá nome à abertura e compara com os cursos; guarda o resultado na própria partida
export async function prepare(games, say, stop) {
  const todo = games.filter(g => !g.o);
  for (let i = 0; todo.length && !(window.__app && window.__app.nameOf) && i < 300; i++) await new Promise(r => setTimeout(r, 100)); // a página ainda está carregando
  for (let i = 0; i < todo.length; i++) {
    if (i % 8 === 0) { say(i, todo.length); await new Promise(r => setTimeout(r)); if (stop()) return false; }
    const g = todo[i], n = window.__app.nameOf(g.sans), o = openingCheck(g.sans.slice(0, 30), g.color, TR_COURSES);
    g.o = { ...n, ...(o && o.common >= 6 ? { c: o.c, ...(o.left && o.left.mine ? { left: o.left.line } : {}) } : {}) };
  }
  return todo.length > 0;
}
export function paces(games) {
  const c = {}; games.forEach(g => { const p = St.paceOf(g); c[p] = (c[p] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}

// x: { games (mais nova primeiro), pace, diagnose, topic, esc, plural, trained }
export function view(x) {
  const { esc, plural } = x, all = paces(x.games), pace = all.some(p => p[0] === x.pace) ? x.pace : (all.find(p => p[0] !== 'bot') || all[0])[0];
  // período: o relatório olha para o que o jogador faz agora; o histórico todo continua a um toque
  const whole = x.games.filter(g => St.paceOf(g) === pace), count = { 30: St.within(whole, 30).length, 90: St.within(whole, 90).length, 0: whole.length };
  const spans = [[30, 'Último mês'], [90, 'Últimos 3 meses'], [0, 'Tudo']].filter(([d]) => !d || count[d] >= 5 && count[d] < whole.length);
  const days = spans.some(([d]) => d === x.days) ? x.days : spans.some(([d]) => d === 90) ? 90 : 0;
  const games = St.within(whole, days), now = St.within(whole, days || 90), done = games.filter(g => g.r), t = St.tally(games), W = St.tally(games.filter(g => g.color === 'w')), B = St.tally(games.filter(g => g.color === 'b'));
  const course = id => TR_COURSES.find(c => c.id === id), btn = (attr, txt, cls = '') => `<button class="btn sm ${cls}" ${attr}>${txt}</button>`;
  const few = (n, min, what) => (n < min ? `<p class="gfew">Amostra pequena: ${n === 0 ? 'nenhuma' : n} ${n === 1 || n === 0 ? what[0] : what[1]}. Leia como pista, não como conclusão.</p>` : '');
  const sec = (title, body) => `<h4 class="sec">${title}</h4>${body}`;
  const wdl = r => (r.n ? `<span class="gwdl" aria-hidden="true">${[['v', r.v], ['e', r.e], ['d', r.d]].filter(k => k[1]).map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</span>` : '');
  const score = r => `${r.v}V ${r.e}E ${r.d}D`;
  const meter = (name, v, max, txt) => `<div class="gmeter"><span>${name}</span><span class="tbar"><i style="width:${max ? v / max * 100 : 0}%"></i></span><span>${txt}</span></div>`;

  const topics = x.diagnose(done).sort((a, b) => b.cost - a.cost), weak = St.weakOpenings(now), ck = St.clock(games), conv = St.conversion(done), ph = St.phases(done), en = St.ends(games);

  // 1. resumo: no máximo quatro recados, cada um com a prova e o que fazer
  const top = topics.find(k => k.errs.length), find = [];
  if (top) find.push([`<b>${top.t.t}</b> foi o que mais custou: ${plural(top.errs.length, 'erro')} em ${top.ids.length} de ${plural(done.length, 'partida analisada', 'partidas analisadas')}.`, btn(`data-otopic="${top.id}"`, 'Treinar', 'primary')]);
  if (weak[0]) { const o = weak[0], c = o.course && course(o.course); find.push([`<b>${esc(o.fam)}</b>, de ${o.color === 'w' ? 'brancas' : 'pretas'}, rende ${pc(o.t.pct)} em ${o.t.n} partidas recentes; sua média é ${pc(t.pct)}.`, c ? btn(`data-ocourse="${c.id}"`, 'Abrir o curso', 'soft') : '']); }
  if (ck.onTime >= 2 && ck.onTime / ck.lost >= 0.2) find.push([`<b>O relógio</b> decidiu ${ck.onTime} das suas ${ck.lost} derrotas.`, btn('data-ogo="gtime"', 'Ver o tempo', 'soft')]);
  if (conv.n >= 3 && conv.won / conv.n < 0.75) find.push([`<b>Posições ganhas:</b> você venceu ${conv.won} das ${conv.n} em que teve vantagem clara.`, btn('data-ogo="gconv"', 'Ver mais', 'soft')]);
  const resumo = find.length ? find.map(([a, b]) => `<div class="gfind"><p>${a}</p>${b}</div>`).join('') : `<p class="small">${done.length ? 'Nada se destacou como problema nestas partidas.' : 'Analise algumas partidas para o resumo apontar o que treinar.'}</p>`;

  // evolução: sempre no histórico todo do ritmo, qualquer que seja o período
  const evo = St.evolution(whole, x.topics), TAG = { 1: ['m', 'Melhorou'], 0: ['n', 'Parecido'], '-1': ['gdown', 'Piorou'] };
  const val = (r, v) => (r.kind === 'pct' ? pc(v) : nf(v, 1));
  const evoRows = k => evo.rows.filter(r => r.kind === k).map(r => `<div class="gevo"><span>${r.name}</span><span>${val(r, r.was)} → <b>${val(r, r.now)}</b></span><span class="tbadge ${TAG[r.dir][0]}">${TAG[r.dir][1]}</span></div>`).join('');
  const evoHtml = sec('Sua evolução', `${evo.n ? `<p class="muted small" style="margin:0">Aproveitamento: as ${evo.n} partidas mais recentes contra as ${evo.n} anteriores.</p>${evoRows('pct')}` : `<p class="small" style="margin:0">Com 16 partidas ou mais deste ritmo, aparece aqui a comparação dos resultados.</p>`}
    ${evo.m ? `<p class="muted small" style="margin:12px 0 0">Erros por partida: as ${evo.m} analisadas mais recentes contra as ${evo.m} anteriores.</p>${evoRows('rate') || '<p class="small">Quase nenhum erro importante nos dois períodos.</p>'}` : `<p class="small" style="margin:10px 0 0">Para comparar os erros, são necessárias 16 partidas analisadas; você tem ${evo.have[1]}.</p>${x.lite ? `<div class="row">${btn('data-omore', `Analisar mais ${Math.min(20, x.lite)}`, 'soft')}</div>` : ''}`}
    ${evo.rows.some(r => !r.dir) ? '<p class="muted small" style="margin:8px 0 0">“Parecido”: a diferença é pequena e pode ser acaso.</p>' : ''}`);

  // 2. rating
  const rt = St.rating([...games].reverse()), rv = rt.map(k => k.r), lo = Math.min(...rv), hi = Math.max(...rv), last = rv[rv.length - 1], diff = last - rv[0];
  const pad = Math.max(10, (hi - lo) * 0.12), y = v => 100 - (v - lo + pad) / (hi - lo + 2 * pad) * 100;
  const chart = rt.length < 5 ? '' : sec('Seu rating', `<div class="gchart" id="orate" role="img" aria-label="Rating de ${rv[0]} a ${last} em ${rt.length} partidas; menor ${lo}, maior ${hi}"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polyline points="${rv.map((v, i) => `${(i / (rv.length - 1) * 1000).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="#1d6b4b" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><span class="tip" hidden></span></div>
    <p class="small" style="margin:6px 0 0">De ${rv[0]} para <b>${last}</b> em ${rt.length} partidas (${diff ? (diff > 0 ? '+' : '−') + Math.abs(diff) : 'igual'}). Menor: ${lo}. Maior: ${hi}.</p>`);

  // 3. aberturas
  const opBlock = color => {
    const act = new Set(now.filter(g => g.color === color).map(g => g.o.fam)), l = St.openings(games, color).filter(o => o.fam !== 'Outras' && act.has(o.fam));
    const old = St.openings(whole, color).filter(o => o.fam !== 'Outras' && !act.has(o.fam));
    const before = new Map(St.openings(whole.filter(g => !games.includes(g)), color).map(o => [o.fam, o]));
    const n = color === 'w' ? W : B, shown = l.slice(0, 6);
    const row = o => { const c = o.course && course(o.course), isWeak = weak.some(w => w.fam === o.fam && w.color === color);
      return `<details class="gop" data-op="${esc(o.fam)}" data-c="${color}"><summary><span class="gop-n"><b>${esc(o.fam)}</b>${isWeak ? ' <span class="tbadge l">Treinar</span>' : ''}<span class="muted small">${plural(o.games.length, 'partida')}${o.t.n ? ` · ${score(o.t)}` : ''}</span></span>${o.t.n ? `<span class="gop-r"><b>${pc(o.t.pct)}</b>${wdl(o.t)}</span>` : ''}</summary>
        <div class="gop-in">${o.t.n < St.MIN_OPEN ? '<p class="gfew">Poucas partidas para julgar.</p>' : ''}
        ${before.has(o.fam) && before.get(o.fam).t.n >= 5 && o.t.n >= 5 ? `<p>Antes deste período: ${pc(before.get(o.fam).t.pct)} em ${before.get(o.fam).t.n} partidas. Agora: <b>${pc(o.t.pct)}</b> em ${o.t.n}.</p>` : ''}
        ${o.last ? `<p>Última vez: ${dm(o.last)}.</p>` : ''}
        ${o.ev != null ? `<p>Depois do lance 10, sua posição fica em média em <b>${o.ev > 0 ? '+' : o.ev < 0 ? '−' : ''}${nf(Math.abs(o.ev) / 100, 1)}</b>${o.ev <= -80 ? ': você já sai da abertura pior' : o.ev >= 80 ? ': a abertura vai bem, e o que falta vem depois' : ', ou seja, equilibrada'}.</p>` : ''}
        ${o.vars.length ? `<p>Mais comuns: ${o.vars.slice(0, 3).map(([v, k]) => `${esc(v)} (${k})`).join('; ')}.</p>` : ''}
        ${c ? `<p>Curso ${esc(c.name)}: ${o.left ? `você saiu da linha antes do adversário em ${o.left} de ${plural(o.known, 'partida')}.` : 'você seguiu as linhas até o adversário sair delas.'}</p>` : ''}
        <div class="row">${c ? btn(`data-ocourse="${c.id}"`, 'Abrir o curso', 'soft') : '<span class="muted small">Ainda não há curso desta abertura no site.</span>'}</div>
        <p class="small muted" style="margin-bottom:0">Últimas: ${o.games.slice(0, 3).map(g => (g.r ? `<button class="linkbtn" data-ogame="${g.id}">${esc(x.rival(g))} (${{ v: 'V', d: 'D', e: 'E', '?': '–' }[St.resOf(g)]})</button>` : `${esc(x.rival(g))} (${{ v: 'V', d: 'D', e: 'E', '?': '–' }[St.resOf(g)]})`)).join(' · ')}</p></div></details>`; };
    return sec(color === 'w' ? 'Aberturas de brancas' : 'Defesas de pretas', (l.length ? `<p class="muted small" style="margin:0 0 4px">${color === 'w' ? 'As que mais aparecem quando você começa.' : 'O que você mais enfrenta e como responde.'}${n.n ? ` Sua média: ${pc(n.pct)}.` : ''}</p>` + shown.map(row).join('') + (l.length > 6 ? `<details><summary class="gmoreop">Outras ${l.length - 6}</summary>${l.slice(6).map(row).join('')}</details>` : '') : '<p class="small">Nenhuma partida neste período.</p>') + (old.length ? `<details><summary class="gmoreop">Que você não joga há um tempo (${old.length})</summary><p class="muted small" style="margin:0">Não aparecem nas suas partidas recentes, então ficam fora das recomendações.</p>${old.map(row).join('')}</details>` : ''));
  };

  // 4. erros e táticas
  const maxT = Math.max(...topics.map(k => k.errs.length || k.facts.length), 1);
  const errHtml = topics.length ? [...topics].sort((a, b) => (b.errs.length || b.facts.length) - (a.errs.length || a.facts.length)).map(k => { const n = k.errs.length || k.facts.length; return `<div class="gerrt"><div><b>${k.t.t}</b><span>${k.errs.length ? `${plural(n, 'vez', 'vezes')} em ${plural(k.ids.length, 'partida')}` : plural(n, 'partida')}</span></div><p>${k.t.o}</p><span class="tbar"><i style="width:${n / maxT * 100}%"></i></span></div>`; }).join('') : '<p class="small">Nenhum erro importante nas partidas analisadas.</p>';
  const kinds = {}; done.forEach(g => g.r.errs.forEach(e => { const k = kindOf(e); if (k) { const o = kinds[k] = kinds[k] || { n: 0, ok: 0, his: 0 }; o.n++; if (x.trained(g, e)) o.ok++; if (['contra', 'solta'].includes(e.cat) || k === 'fileira') o.his++; } }));
  const tact = Object.entries(kinds).sort((a, b) => b[1].n - a[1].n);
  const tactHtml = tact.length ? `<ul class="tlines">${tact.map(([k, o]) => `<li><div><b>${SUBS[k][0]}</b> <span class="muted small">${plural(o.n, 'vez', 'vezes')}</span><br><span class="muted small">${SUBS[k][1]}${o.his && o.his < o.n ? ` ${o.his} do adversário e ${o.n - o.his} sua${o.n - o.his === 1 ? '' : 's'} que passou${o.n - o.his === 1 ? '' : 'ram'}.` : ''}</span></div><div class="tl-btns">${btn(`data-okind="${k}"`, `${o.ok}/${o.n} · Treinar`)}</div></li>`).join('')}</ul>` : '<p class="small">Nenhuma tática com nome certo apareceu nas partidas analisadas.</p>';
  const phHtml = ph.pct ? [['abertura', 'Abertura (até o lance 10)'], ['meio', 'Meio-jogo'], ['final', 'Final']].map(([k, n]) => meter(n, ph.pct[k], 100, pc(ph.pct[k]))).join('') : '';

  // 5. tempo
  let time = '';
  if (ck.lost || ck.n) {
    const maxS = Math.max(...ck.per.filter(v => v != null), 0.1), tips = [];
    if (ck.errs >= 5 && ck.fast / ck.errs >= 0.4) tips.push('Boa parte dos erros saiu em lances rápidos. Antes de responder a uma captura ou a um xeque, pare e confira o que o adversário ameaça.');
    if (ck.left.n >= 3 && ck.left.me < ck.left.his - 0.1) tips.push('Você chega ao lance 20 com menos tempo que o adversário. Gaste menos nos lances sem captura nem xeque.');
    if (ck.onTime >= 2) tips.push('Teste partidas com acréscimo, como 15+10, até as derrotas no tempo caírem.');
    time = `<div id="gtime"></div>` + sec('Gestão de tempo', `${ck.lost ? `<p class="small" style="margin:0 0 8px">Perdeu no tempo <b>${ck.onTime} de ${plural(ck.lost, 'derrota')}</b>${ck.wonOnTime ? ` e ganhou no tempo ${plural(ck.wonOnTime, 'vez', 'vezes')}` : ''}.</p>` : ''}
      ${ck.n ? `${['Lances 2 a 10', 'Lances 11 a 25', 'Lance 26 em diante'].map((n, i) => (ck.per[i] == null ? '' : meter(n, ck.per[i], maxS, secs(ck.per[i]) + ' por lance'))).join('')}
      <ul class="gfacts">${ck.left.n ? `<li>No lance 20, sobram em média ${pc(ck.left.me * 100)} do seu tempo; do adversário, ${pc(ck.left.his * 100)}.</li>` : ''}${ck.errs ? `<li>${ck.fast} de ${plural(ck.errs, 'erro importante', 'erros importantes')} saíram em até 3 segundos${ck.low ? `, e ${ck.low} com menos de 10% do tempo no relógio` : ''}.</li>` : ''}</ul>${few(ck.n, 5, ['partida com relógio', 'partidas com relógio'])}`
      : '<p class="small">Estas partidas não trazem o tempo de cada lance. As buscadas no Chess.com costumam trazer.</p>'}
      ${tips.length ? `<div class="gcase"><b>O que fazer:</b> ${tips.slice(0, 2).join(' ')}</div>` : ''}`);
  }
  const how = (o, n) => ['mate', 'tempo', 'desistencia', ''].filter(k => o.c[k]).map(k => `${o.c[k]} ${{ mate: 'por mate', tempo: 'no tempo', desistencia: 'por desistência', '': 'sem motivo informado' }[k]}`).join(', ') || n;

  const html = `<div class="panel" id="oroot"><button class="linkbtn" id="ohome"><svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>Minhas partidas</button>
    <h3 style="margin-top:6px">Relatório geral</h3>
    <p class="muted small" style="margin:0">${plural(games.length, 'partida')}, ${plural(done.length, 'analisada')} com o motor.${done.length < games.length ? ' Erros e táticas vêm só das analisadas.' : ''}</p>
    ${all.length > 1 ? `<div class="gwho" role="group" aria-label="Ritmo">${all.map(([p, n]) => `<button class="btn sm ${p === pace ? 'soft' : ''}" data-opace="${p}" aria-pressed="${p === pace}">${PACE[p] || esc(p)} (${n})</button>`).join('')}</div>` : ''}
    ${spans.length > 1 ? `<div class="gwho" role="group" aria-label="Período" style="margin-top:0">${spans.map(([d, n]) => `<button class="btn sm ${d === days ? 'soft' : ''}" data-odays="${d}" aria-pressed="${d === days}">${n} (${count[d]})</button>`).join('')}</div>` : ''}
    <p class="small" style="margin:10px 0 0">Aproveitamento: vitória vale 1 ponto e empate, meio.</p>
    ${few(t.n, 10, ['partida com resultado', 'partidas com resultado'])}
    <div class="gtiles"><div><b>${t.n ? pc(t.pct) : '–'}</b><span>no total</span>${wdl(t)}<small>${score(t)}</small></div><div><b>${W.n ? pc(W.pct) : '–'}</b><span>brancas</span>${wdl(W)}<small>${score(W)}</small></div><div><b>${B.n ? pc(B.pct) : '–'}</b><span>pretas</span>${wdl(B)}<small>${score(B)}</small></div></div>
    ${sec('O que fazer primeiro', resumo)}${evoHtml}${chart}</div>
    <div class="panel"><h3>Aberturas e defesas</h3>${opBlock('w')}${opBlock('b')}</div>
    <div class="panel"><h3>Erros e táticas</h3>${x.lite ? `<div class="row" style="margin:6px 0 10px">${btn('data-omore', `Analisar mais ${Math.min(20, x.lite)}`, 'soft')}<span class="muted small">quanto mais partidas, mais confiável</span></div>` : ''}${done.length ? `${few(done.length, 5, ['partida analisada', 'partidas analisadas'])}${sec('Erros mais comuns', errHtml)}${sec('Táticas a treinar', tactHtml)}${phHtml ? sec('Onde você perde terreno', `<p class="muted small" style="margin:0 0 4px">Quanto cada fase pesa na soma dos seus lances ruins.</p>${phHtml}`) : ''}` : '<p class="small">Nenhuma partida deste ritmo foi analisada ainda.</p>'}</div>
    <div class="panel"><h3>Tempo e resultado</h3>${time}<div id="gconv"></div>${sec('Posições ganhas', conv.n ? `${meter('Viraram vitória', conv.won, conv.n, `${conv.won} de ${conv.n}`)}${few(conv.n, 5, ['posição ganha', 'posições ganhas'])}` : '<p class="small">Nenhuma vantagem clara, de 3 peões ou mais, nas partidas analisadas.</p>')}
    ${sec('Como as partidas terminam', `<ul class="gfacts"><li>Vitórias: ${how(en.v, 'nenhuma')}.</li><li>Derrotas: ${how(en.d, 'nenhuma')}.</li></ul>`)}</div>`;
  return { html, pace, done, topics, rt, kind: k => done.flatMap(g => g.r.errs.filter(e => kindOf(e) === k).map(e => ({ g, e }))) };
}
