import { boardThumbnail } from '../../board/thumbnail.js';
import { BACK_ICON, byId, confirmWithSecondClick, onClick, progressBar, scrollToTopOnSmallScreen } from '../../shared/dom.js';
import { colorName } from '../../shared/pieces.js';
import { pluralize } from '../../shared/text.js';
import { TOPICS, courseById, courseFilter, courseOf, lineNameOf, startingFen, topicFilter } from './exercises.js';
import {
  filteredExercises, openHome, progress, resetProgress, session, showHome, showList, startExercise, startMixed, startNext,
} from './session.js';

// ---------- tela inicial ----------

export function renderHome(panel) {
  byId('mstatus').textContent = 'Escolha por onde começar';
  if (session.hasFailedToLoad) renderLoadError(panel);
  else if (!session.exercises) panel.innerHTML = '<div class="panel"><p class="muted">Carregando exercícios…</p></div>';
  else renderChoices(panel);
}

function renderLoadError(panel) {
  panel.innerHTML = '<div class="panel"><h3>Treinar meio-jogo</h3><div class="tmsg bad">Não foi possível carregar os exercícios. Verifique a conexão.</div><div class="row"><button class="btn" id="mretry">Tentar de novo</button></div></div>';
  onClick(panel, '#mretry', openHome);
}

function renderChoices(panel) {
  const { exercises } = session;
  const courseIds = [...new Set(exercises.map(exercise => exercise.c))];
  const topicIds = Object.keys(TOPICS).filter(topic => exercises.some(exercise => exercise.th === topic));
  const resetButton = progress.hasStarted ? '<button class="linkbtn" id="mreset">Zerar progresso</button>' : '';
  panel.innerHTML = `<div class="panel"><h3>Treinar meio-jogo</h3>
    <p class="small">Cada exercício começa onde uma linha das suas aberturas termina. Primeiro você escolhe o plano, depois joga de 4 a 6 lances para executá-lo.</p>
    <p class="muted small">O adversário joga bem, mas não perfeito: às vezes ele erra, e cabe a você perceber.</p>
    <div style="margin:14px 0 4px">${progressHtml(exercises)}</div>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="mgo">${progress.hasStarted ? 'Continuar' : 'Começar'}</button></div>
    <h4 class="sec">Por abertura</h4>${courseIds.map(courseCard).join('')}
    <h4 class="sec">Por tema</h4><ul class="tlines">${topicIds.map(topicItem).join('')}</ul>
    ${resetButton}</div>`;
  const openList = createFilter => ({ dataset }) => {
    showList(createFilter(dataset.v));
    scrollToTopOnSmallScreen();
  };
  onClick(panel, '#mgo', startMixed);
  onClick(panel, '[data-f="c"]', openList(courseFilter));
  onClick(panel, '[data-f="th"]', openList(topicFilter));
  onClick(panel, '#mreset', button => confirmWithSecondClick(button, 'Clique de novo para apagar seu progresso', resetProgress));
}

function progressHtml(exercises) {
  const perfect = progress.countPerfect(exercises);
  return `<span class="tc-prog">${progressBar(perfect, exercises.length)}${perfect} de ${exercises.length} sem erro</span>`;
}

const thumbnailOf = exercise => boardThumbnail(startingFen(exercise), courseOf(exercise).color === 'b');

function courseCard(courseId) {
  const { name, color } = courseById(courseId);
  const exercises = filteredExercises(courseFilter(courseId));
  return `<button class="tcourse" data-f="c" data-v="${courseId}">${thumbnailOf(exercises[0])}<span class="tc-txt"><span class="tc-name">${name} <small>de ${colorName(color)}</small></span><span class="tc-blurb">${pluralize(exercises.length, 'exercício')}</span>${progressHtml(exercises)}</span></button>`;
}

function topicItem(topicId) {
  const { name, description } = TOPICS[topicId];
  const exercises = filteredExercises(topicFilter(topicId));
  return `<li><div><b>${name}</b><br><span class="muted small">${description}</span></div><div class="tl-btns"><button class="btn sm" data-f="th" data-v="${topicId}" aria-label="Treinar ${name}">${progress.countPerfect(exercises)}/${exercises.length} · Treinar</button></div></li>`;
}

// ---------- exercícios de uma abertura ou tema ----------

export function renderList(panel) {
  const { filter } = session;
  const exercises = filteredExercises();
  const hasStarted = exercises.some(exercise => progress.isDone(exercise));
  byId('mstatus').textContent = filter.name;
  panel.innerHTML = `<div class="panel"><button class="linkbtn" id="mback">${BACK_ICON}Meio-jogo</button>
    <h3 style="margin-top:6px">${filter.name}</h3>${filter.description ? `<p class="small">${filter.description}</p>` : ''}
    ${progressHtml(exercises)}
    <div class="row" style="margin:14px 0 10px"><button class="btn primary" id="mgo">${hasStarted ? 'Continuar' : 'Começar'}</button></div>
    ${exercises.map(exercise => exerciseCard(exercise, filter.isCourse)).join('')}</div>`;
  onClick(panel, '#mback', () => {
    showHome();
    scrollToTopOnSmallScreen();
  });
  onClick(panel, '#mgo', startNext);
  onClick(panel, '[data-ex]', ({ dataset }) => startExercise(exercises.find(({ id }) => id === dataset.ex)));
}

/** O título entrega o plano: só aparece depois que o exercício foi feito. */
function exerciseCard(exercise, isInsideCourse) {
  const isDone = progress.isDone(exercise);
  const courseName = courseOf(exercise).name;
  const lineName = lineNameOf(exercise);
  const [title, detail] = isDone
    ? [exercise.t, isInsideCourse ? lineName : `${courseName} · ${lineName}`]
    : isInsideCourse ? [lineName, 'Qual é o plano aqui?'] : [courseName, lineName];
  const badge = isDone ? resultBadge(progress.isPerfect(exercise)) : '';
  return `<button class="tcourse mg" data-ex="${exercise.id}">${thumbnailOf(exercise)}<span class="tc-txt"><span class="tc-name">${title}</span><span class="tc-blurb">${detail}</span>${badge}</span></button>`;
}

const resultBadge = isPerfect =>
  `<span class="tbadge ${isPerfect ? 'm' : 'n'}" style="margin:0">${isPerfect ? 'Sem erro' : 'Refazer'}</span>`;
