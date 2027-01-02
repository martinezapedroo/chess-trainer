import { OPENING_COURSES } from '../../data/courses.js';
import { BACK_ICON, byId, confirmWithSecondClick, onClick } from '../../shared/dom.js';
import { formatEvaluation } from '../../shared/evaluation.js';
import { figurineText } from '../../shared/notation.js';
import { lowerColorName } from '../../shared/pieces.js';
import { ServiceName, findService } from '../../shared/services.js';
import { escapeHtml, pluralize } from '../../shared/text.js';
import { importantMistakes } from '../categories.js';
import { dateText, numberedMove, opponentName, resultText } from '../game-text.js';
import { library } from '../library.js';
import { goBack, goToPly } from '../navigation.js';
import { View, screen } from '../screen.js';
import { byLoss, diagnose } from '../topics.js';
import { trainMistakes } from '../training/sequence-training.js';
import { bindAdvantageChart, advantageChartHtml, markChartPosition } from './advantage-chart.js';
import { bindTopicCards, moreTopicsHtml, topicCard } from './topic-card.js';

const PRIORITIES = 3;
const MIN_KNOWN_OPENING_PLIES = 8;

export function renderReport(panel) {
  const { game } = screen;
  const diagnoses = diagnose([game], library);
  const mistakes = importantMistakes(game).map(mistake => ({ game, mistake })).sort(byLoss);
  panel.innerHTML = `<div class="panel"><button class="linkbtn" id="ghome">${BACK_ICON}${screen.reportOrigin === View.OVERVIEW ? 'Relatório geral' : 'Minhas partidas'}</button>
      <h3 style="margin-top:6px">Contra ${escapeHtml(opponentName(game))}</h3><p class="muted small" style="margin:0">${[resultText(game), `de ${lowerColorName(game.color)}`, dateText(game)].filter(Boolean).join(' · ')}</p>
      ${advantageChartHtml(game)}
      ${successesHtml(game, mistakes.length)}
      ${prioritiesHtml(diagnoses.slice(0, PRIORITIES), game)}
      ${moreTopicsHtml(diagnoses.slice(PRIORITIES), PRIORITIES, [game])}
      ${mistakes.length > 1 ? `<div class="row" style="margin-top:14px"><button class="btn" id="gtrainall">Treinar os ${mistakes.length} erros desta partida</button></div>` : ''}
      ${openingHtml(game)}
      ${hardMovesHtml(game.r.hard)}
      <details style="margin-top:8px"><summary style="padding:10px 0;font-weight:600;font-size:14.5px">Todos os lances</summary><div class="pl">${game.sans.map(moveButton).join(' ')}</div></details>
      <div class="row" style="margin-top:6px"><button class="linkbtn" id="gdel">Apagar esta partida</button></div></div>`;
  bindAdvantageChart(game);
  bindTopicCards(panel, diagnoses, View.REPORT);
  onClick(panel, '#ghome', goBack);
  onClick(panel, '.pl-mv', ({ dataset }) => goToPly(Number(dataset.at)));
  onClick(panel, '#gtrainall', () => trainMistakes(mistakes, View.REPORT));
  onClick(panel, '#gline', () => studyCourseLine(game.r.op));
  onClick(panel, '#gdel', button => confirmWithSecondClick(button, 'Clique de novo para apagar', () => {
    library.remove(game);
    library.save();
    goBack();
  }));
  showCurrentPosition(panel);
}

/** Posição atual no gráfico, na lista de lances e no texto de cima. */
export function showCurrentPosition(panel) {
  const { game, shownIndex } = screen;
  byId('gstatus').innerHTML = positionStatus(game, shownIndex);
  markChartPosition(shownIndex / game.sans.length);
  panel.querySelectorAll('.pl-mv').forEach(button => button.classList.toggle('cur', Number(button.dataset.at) === shownIndex));
}

function positionStatus({ sans, r: report }, ply) {
  const nextMistake = report.errs.find(mistake => mistake.ply === ply + 1);
  if (nextMistake) return `Você jogou ${numberedMove(nextMistake.ply, nextMistake.san)}; melhor era ${figurineText(nextMistake.best)}`;
  return ply ? `Depois de ${numberedMove(ply, sans[ply - 1])} · ${formatEvaluation(report.ev[ply])}` : 'Início da partida';
}

function successesHtml({ r: { chances: [used, total], op: opening } }, mistakeCount) {
  const successes = [
    !mistakeCount && 'Nenhum erro importante para o seu momento.',
    used && (total === 1 ? 'Você aproveitou o erro grande do adversário.' : `Você aproveitou ${used} de ${total} erros grandes do adversário.`),
    opening?.common >= MIN_KNOWN_OPENING_PLIES && !opening.left?.mine && 'Você conhecia a abertura: não saiu da linha do curso antes do adversário.',
  ].filter(Boolean);
  return successes.length ? `<h4 class="sec">O que deu certo</h4><ul class="gfacts">${successes.map(text => `<li>${text}</li>`).join('')}</ul>` : '';
}

function prioritiesHtml(diagnoses, game) {
  if (!diagnoses.length) return '';
  const title = diagnoses.length > 1 ? `As ${diagnoses.length} prioridades desta partida` : 'A prioridade desta partida';
  return `<h4 class="sec">${title}</h4>${diagnoses.map((diagnosis, index) => topicCard(diagnosis, index, [game])).join('')}`;
}

function hardMovesHtml(count) {
  if (!count) return '';
  return `<p class="muted small" style="margin:18px 0 0">${count === 1 ? 'Outro lance também perdeu' : `Outros ${count} lances também perderam`} algo, mas pediam um cálculo mais longo. Por enquanto, não são prioridade.</p>`;
}

const moveButton = (san, index) =>
  `<button class="pl-mv" data-at="${index + 1}">${index % 2 ? '' : `${index / 2 + 1}. `}${figurineText(san)}</button>`;

// ---------- abertura ----------

const courseById = id => OPENING_COURSES.find(course => course.id === id);

function openingHtml({ sans, r: { op: opening } }) {
  const course = opening && courseById(opening.c);
  if (!course) return '';
  const { left: departure, common } = opening;
  const followed = pluralize(Math.ceil(common / 2), 'lance');
  if (!departure) return openingSection(`Você seguiu o curso ${escapeHtml(course.name)} até o fim de uma linha (${followed}).`);
  const move = `<b>${numberedMove(departure.ply, sans[departure.ply - 1])}</b>`;
  const outcome = departure.mine
    ? `Em ${move} você saiu da linha; o curso joga <b>${departure.want.map(figurineText).join(' ou ')}</b>.`
    : `Depois, ${move} do adversário não está no curso.`;
  const canStudy = departure.mine && course.lines.some(line => line.id === departure.line);
  return openingSection(`A partida seguiu o curso ${escapeHtml(course.name)} por ${followed}. ${outcome}`)
    + (canStudy ? '<div class="row"><button class="btn sm" id="gline">Estudar essa linha</button></div>' : '');
}

const openingSection = text => `<h4 class="sec">Abertura</h4><p class="small" style="margin:0">${text}</p>`;

function studyCourseLine({ c: courseId, left: departure }) {
  const course = courseById(courseId);
  findService(ServiceName.OPENINGS).learnLine(course, course.lines.findIndex(line => line.id === departure.line));
}
