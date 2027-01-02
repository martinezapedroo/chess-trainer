import { boardThumbnail } from '../../board/thumbnail.js';
import { BACK_ICON, byId, confirmWithSecondClick, onClick, progressBar, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { choosePhase, currentPuzzles, openTheme, progress, resetProgress, session, showThemes, startNextPuzzle } from './session.js';
import { DECISIONS, PHASES, THEMES } from './themes.js';

const HOW_TO_DECIDE = `<details class="check"><summary>Como decidir numa partida</summary><ol>
    <li><b>Se eu capturar, quem retoma?</b> Se ninguém retoma bem, você ganhou um peão. Se a retomada coloca uma peça dele numa casa melhor ou abre uma coluna para a torre dele, a captura ajuda o adversário.</li>
    <li><b>Se eu ignorar, o que ele ameaça?</b> Veja se a captura dele ganha algo. Se não ganha, você não precisa resolver a tensão agora.</li>
    <li><b>Se eu avançar, ataco alguma peça?</b> Avançar costuma valer quando ganha tempo, cria um peão passado ou tira espaço. Confira se o peão não fica fraco.</li>
    <li><b>Tenho algo mais forte?</b> Xeques, capturas de peças e ameaças maiores vêm antes da troca de peões.</li></ol></details>`;

export function renderThemes(panel) {
  byId('pstatus').textContent = 'Escolha um tema para treinar';
  panel.innerHTML = `<div class="panel"><h3>Treinar táticas</h3><p class="muted small">Cada tema trabalha uma decisão específica com posições para resolver no tabuleiro.</p>
    ${THEMES.map(themeCard).join('')}</div>`;
  onClick(panel, '[data-t]', ({ dataset }) => openTheme(THEMES[dataset.t]));
}

const themeCard = ({ fen, name, blurb }, index) =>
  `<button class="tcourse" data-t="${index}">${boardThumbnail(fen)}<span class="tc-txt"><span class="tc-name">${name}</span><span class="tc-blurb">${blurb}</span></span></button>`;

export function renderHome(panel) {
  const { theme, puzzles, hasFailedToLoad } = session;
  byId('pstatus').textContent = theme.name;
  if (hasFailedToLoad) renderLoadError(panel, theme);
  else if (!puzzles) panel.innerHTML = '<div class="panel"><p class="muted">Carregando exercícios…</p></div>';
  else renderThemeHome(panel, theme);
}

function renderLoadError(panel, theme) {
  panel.innerHTML = `<div class="panel"><h3>${theme.name}</h3><div class="tmsg bad">Não foi possível carregar os exercícios. Verifique a conexão.</div><div class="row"><button class="btn" id="pretry">Tentar de novo</button></div></div>`;
  onClick(panel, '#pretry', () => openTheme(theme));
}

function renderThemeHome(panel, theme) {
  const puzzles = currentPuzzles();
  const solved = progress.countSolved(theme, puzzles);
  panel.innerHTML = `<div class="panel"><button class="linkbtn" id="pback">${BACK_ICON}Táticas</button>
    <h3 style="margin-top:6px">${theme.name}</h3>
    <p class="small">O adversário acaba de jogar um peão que você pode capturar com o seu. Encontre o melhor lance. A resposta sempre é uma destas decisões:</p>
    <ul class="pdec"><li><b>Capturar</b> o peão com o seu peão.</li><li><b>Avançar</b> o peão que podia capturar.</li><li><b>Ignorar</b> a troca e jogar outra coisa.</li></ul>
    <div class="pphase" role="group" aria-label="Fase da partida">${Object.entries(PHASES).map(phaseButton).join('')}</div>
    <div class="tc-prog">${progressBar(solved, puzzles.length)}${solved} de ${puzzles.length} resolvidos de primeira</div>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="pgo">${progress.hasStarted(theme) ? 'Continuar' : 'Começar'}</button></div>
    ${HOW_TO_DECIDE}
    ${performanceHtml(theme)}</div>`;
  onClick(panel, '#pback', () => {
    showThemes();
    scrollToTopOnSmallScreen();
  });
  onClick(panel, '[data-ph]', ({ dataset }) => choosePhase(dataset.ph));
  onClick(panel, '#pgo', startNextPuzzle);
  onClick(panel, '#preset', button => confirmWithSecondClick(button, 'Clique de novo para apagar seu progresso', resetProgress));
}

function phaseButton([phase, name]) {
  const isSelected = session.phase === phase;
  return `<button class="btn sm ${isSelected ? 'primary' : ''}" aria-pressed="${isSelected}" data-ph="${phase}">${name}</button>`;
}

function performanceHtml(theme) {
  if (!progress.hasStarted(theme)) return '';
  return `<h4 class="sec">Seu desempenho</h4><p class="muted small">Acertos na primeira tentativa, pela decisão que a posição pedia.</p>
    ${Object.keys(DECISIONS).map(decision => decisionRow(theme, decision)).join('')}
    ${commonMistakeHtml(theme)}<button class="linkbtn" id="preset">Zerar progresso</button>`;
}

function decisionRow(theme, decision) {
  const { total, correct } = progress.resultsByDecision(theme, decision);
  return `<div class="pst"><span>${DECISIONS[decision].name}</span>${progressBar(correct, total || 1)}<span class="muted small">${total ? `${correct} de ${total}` : 'ainda não'}</span></div>`;
}

function commonMistakeHtml(theme) {
  const mistake = progress.commonMistake(theme);
  return mistake
    ? `<p class="small">Quando você erra a decisão, o mais comum é <b>${DECISIONS[mistake.decision].infinitive}</b> (${mistake.times} de ${mistake.total} vezes).</p>` : '';
}
