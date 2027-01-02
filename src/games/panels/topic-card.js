import { onClick, progressBar } from '../../shared/dom.js';
import { pluralize } from '../../shared/text.js';
import { BACK_RANK_MATE, FactCategory, Motif } from '../categories.js';
import { mistakeKey } from '../game-library.js';
import { describeFact, describeMistake } from '../game-text.js';
import { library } from '../library.js';
import { openReport } from '../navigation.js';
import { refresh } from '../screen.js';
import { trainMistakes } from '../training/sequence-training.js';
import { continueAgainstBot } from './bot-link.js';

const DETAIL_NAMES = {
  [Motif.PIN]: 'cravada',
  [Motif.FORK]: 'ataque duplo',
  [Motif.DISCOVERED]: 'ataque descoberto',
  [Motif.SKEWER]: 'espeto',
  [BACK_RANK_MATE]: 'mate na última fileira',
};

export const progressHtml = (done, total, text) => `<span class="tc-prog">${progressBar(done, total)}${text}</span>`;

/** Um assunto do plano de estudo, com a prova tirada das partidas. position: ordem dele na lista, a partir de 0. */
export function topicCard(diagnosis, position, games) {
  const { topic, mistakes, trainedCount } = diagnosis;
  const progress = mistakes.length
    ? progressHtml(trainedCount, mistakes.length, `${trainedCount} de ${pluralize(mistakes.length, 'posição treinada', 'posições treinadas')}`) : '';
  return `<div class="gtopic"><h4><i>${position + 1}</i><span>${topic.title}</span></h4><p>${summaryHtml(diagnosis, games)}</p>
      <p>${topic.advice}</p>${evidenceHtml(diagnosis, games.length > 1)}
      <div class="row">${actionsHtml(diagnosis, position === 0)}</div>
      ${progress}</div>`;
}

function summaryHtml({ mistakes, gameIds }, games) {
  const details = detailCounts(mistakes);
  return [
    games.length > 1 ? repetitionBadge(gameIds.length, games.length) : '',
    details ? `<span class="muted small">${details}</span>` : '',
  ].filter(Boolean).join(' ');
}

function repetitionBadge(count, total) {
  const isRepeated = count > 1;
  return `<span class="tbadge ${isRepeated ? 'l' : 'n'}" style="margin:0">${isRepeated ? `Se repete: ${count} de ${total} partidas` : 'Aconteceu em 1 partida'}</span>`;
}

function detailCounts(mistakes) {
  const counts = {};
  mistakes.map(({ mistake }) => DETAIL_NAMES[mistake.sub]).filter(Boolean).forEach(name => { counts[name] = (counts[name] || 0) + 1; });
  return Object.entries(counts).map(([name, count]) => `${count}× ${name}`).join(', ');
}

function evidenceHtml({ mistakes, facts }, hasManyGames) {
  if (!mistakes.length) return `<div class="gcase">${describeFact(facts[0])}</div>`;
  const label = hasManyGames ? 'Ver na partida' : 'Ver no tabuleiro';
  return mistakes.slice(0, hasManyGames ? 1 : 2).map(({ game, mistake }) =>
    `<div class="gcase">${describeMistake(mistake)} <button class="linkbtn" data-see="${mistakeKey(game, mistake)}">${label}</button></div>`).join('');
}

function actionsHtml({ topic, mistakes, facts, isDone }, isFirst) {
  const mainButton = (attribute, label) => `<button class="btn ${isFirst ? 'primary' : 'soft'}" ${attribute}>${label}</button>`;
  if (mistakes.length) return mainButton(`data-train="${topic.id}"`, isDone ? 'Treinar de novo' : 'Treinar');
  const practise = topic.fact === FactCategory.MISSED_WIN
    ? mainButton(`data-adv="${facts[0].game.id}"`, 'Jogar essa posição contra o bot') : '';
  return `${practise}<button class="btn" data-man="${topic.id}">${isDone ? 'Marcar como não treinado' : 'Marcar como treinado'}</button>`;
}

/** origin: tela para onde o treino volta. */
export function bindTopicCards(panel, diagnoses, origin) {
  const diagnosisOf = topicId => diagnoses.find(({ topic }) => topic.id === topicId);
  onClick(panel, '[data-train]', ({ dataset }) => trainMistakes(diagnosisOf(dataset.train).mistakes, origin));
  onClick(panel, '[data-man]', ({ dataset }) => {
    const { topic, gameIds, isDone } = diagnosisOf(dataset.man);
    library.setTopicPractised(topic.id, gameIds, !isDone);
    refresh();
  });
  onClick(panel, '[data-see]', ({ dataset }) => {
    const [gameId, ply] = dataset.see.split(':');
    openReport(library.findById(gameId), { ply: Number(ply) - 1 });
  });
  onClick(panel, '[data-adv]', ({ dataset }) => {
    const game = library.findById(dataset.adv);
    const { at } = game.r.facts.find(({ cat }) => cat === FactCategory.MISSED_WIN);
    continueAgainstBot(game, game.sans.slice(0, at));
  });
}

export const moreTopicsHtml = (diagnoses, firstPosition, games) => (diagnoses.length
  ? `<details style="margin-top:6px"><summary style="padding:10px 0;font-weight:600;font-size:14.5px">Outros pontos (${diagnoses.length})</summary>${diagnoses.map((diagnosis, index) => topicCard(diagnosis, index + firstPosition, games)).join('')}</details>` : '');
