import { boardThumbnail } from '../../board/thumbnail.js';
import { OPENING_COURSES } from '../../data/courses.js';
import { BACK_ICON, byId, confirmWithSecondClick, onClick, progressBar, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { figurineText } from '../../shared/notation.js';
import { colorName } from '../../shared/pieces.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { showToast } from '../../shared/toast.js';
import { commonPosition, learnLine, openCourse, practiceLine, progress, showCourses, session, startReview } from './session.js';

const SHORT_TOAST_MS = 3500;
const DEFAULT_GROUPS = [['main', 'Linhas principais', ''], ['error', 'Erros possíveis do oponente', '']];

const richText = text => figurineText(escapeHtml(text));
const sectionHeader = (title, description) => `<h4 class="sec">${title}</h4><p class="muted small">${description}</p>`;

// ---------- lista de aberturas ----------

export function renderCourseList(panel) {
  byId('tstatus').textContent = 'Escolha uma abertura ou defesa para treinar';
  panel.innerHTML = `<div class="panel"><h3>Aberturas e defesas</h3><p class="muted small">Cada linha é ensinada em duas fases: primeiro você <b>aprende</b> seguindo as setas, depois <b>pratica</b> sem ajuda até acertar tudo. Além das linhas principais, há linhas com <b>erros comuns do oponente</b> para você aprender a punir.</p>
    ${courseSection('w', 'Aberturas')}${courseSection('b', 'Defesas')}</div>`;
  onClick(panel, '.tcourse', ({ dataset }) => {
    openCourse(OPENING_COURSES[dataset.c]);
    scrollToTopOnSmallScreen();
  });
}

const courseSection = (color, title) => sectionHeader(title, `Você joga de ${colorName(color)}.`)
  + OPENING_COURSES.map((course, index) => (course.color === color ? courseCard(course, index) : '')).join('');

function courseCard(course, index) {
  const mastered = progress.count(course, 'mastered');
  const total = course.lines.length;
  return `<button class="tcourse" data-c="${index}">${boardThumbnail(commonPosition(course).fen(), course.color === 'b')}<span class="tc-txt"><span class="tc-name">${escapeHtml(course.name)} <small>${course.eco}</small></span><span class="tc-blurb">${richText(course.blurb)}</span>
    <span class="tc-prog">${progressBar(mastered, total)}${mastered}/${total} linhas dominadas</span></span></button>`;
}

// ---------- linhas de uma abertura ----------

export function renderCourse(panel) {
  const { course } = session;
  const learned = progress.count(course, 'learned');
  byId('tstatus').textContent = `${course.name} · você joga de ${colorName(course.color)}`;
  panel.innerHTML = `<div class="panel"><button class="linkbtn" id="tcourses">${BACK_ICON}Aberturas e defesas</button>
    <h3 style="margin-top:8px">${escapeHtml(course.name)}</h3><p class="small">${escapeHtml(course.intro)}</p>
    <div class="row"><button class="btn primary" id="tqueue" ${learned ? '' : 'disabled'}>Praticar todas as aprendidas (${learned})</button><button class="linkbtn" id="treset">Zerar progresso</button></div>
    ${(course.groups || DEFAULT_GROUPS).map(group => lineGroup(course, group)).join('')}</div>`;
  bindCourse(panel, course);
}

function lineGroup(course, [groupId, title, description]) {
  const items = course.lines.map((line, index) => (line.group === groupId ? lineItem(course, line, index) : ''));
  return `${sectionHeader(richText(title), escapeHtml(description))}<ul class="tlines">${items.join('')}</ul>`;
}

function lineItem(course, line, index) {
  const { learned, mastered, runs, best } = progress.of(course, line);
  const badge = mastered ? '<span class="tbadge m">✓ dominada</span>'
    : learned ? '<span class="tbadge l">aprendida</span>' : '<span class="tbadge n">nova</span>';
  const plies = line.moves.split(' ').length;
  const ownMoves = course.color === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2);
  return `<li><div><b>${richText(line.name)}</b> ${badge}<div class="muted small">${ownMoves} lances seus${runs ? ` · melhor prática: ${pluralize(best, 'erro')}` : ''}</div></div>
    <div class="tl-btns"><button class="btn sm ${learned ? '' : 'soft'}" data-learn="${index}">Aprender</button><button class="btn sm ${learned ? 'soft' : ''}" data-prac="${index}" ${learned ? '' : 'disabled title="Aprenda a linha primeiro"'}>Praticar</button></div></li>`;
}

function bindCourse(panel, course) {
  onClick(panel, '#tcourses', () => {
    showCourses();
    scrollToTopOnSmallScreen();
  });
  onClick(panel, '#tqueue', startReview);
  onClick(panel, '#treset', button => confirmWithSecondClick(button, 'Clique de novo para apagar seu progresso', () => {
    progress.reset(course);
    renderCourse(panel);
    showToast('Progresso zerado.', { duration: SHORT_TOAST_MS });
  }));
  onClick(panel, '[data-learn]', ({ dataset }) => learnLine(Number(dataset.learn)));
  onClick(panel, '[data-prac]', ({ dataset }) => practiceLine(Number(dataset.prac)));
}
