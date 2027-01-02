import { pluralize } from '../../shared/text.js';
import { BACK_RANK_MATE, MISSED_MATE, MistakeCategory, Motif, Phase, isOpponentChance } from '../categories.js';
import { groupBy } from '../../shared/collections.js';
import { analyzeMoreButton } from './evolution-section.js';
import { formatPercent, meter, section, smallButton, smallSampleWarning } from './html.js';

const MIN_ANALYZED_GAMES = 5;

const TACTICS = {
  [Motif.FORK]: { name: 'Ataque duplo (garfo)', description: 'Uma peça ataca duas ao mesmo tempo.' },
  [Motif.PIN]: { name: 'Cravada', description: 'A peça não pode sair sem expor outra atrás dela.' },
  [Motif.DISCOVERED]: { name: 'Ataque descoberto', description: 'Uma peça sai e abre o ataque de outra.' },
  [Motif.SKEWER]: { name: 'Espeto', description: 'A peça da frente sai e a de trás cai.' },
  [BACK_RANK_MATE]: { name: 'Mate na última fileira', description: 'O rei fica preso atrás dos próprios peões.' },
  [MistakeCategory.HANGING_PIECE]: { name: 'Peça solta', description: 'Peça deixada onde o adversário captura com lucro.' },
  [MistakeCategory.FREE_CAPTURE]: { name: 'Captura grátis', description: 'Peça do adversário que dava para tomar.' },
  matep: { name: 'Mate que passou', description: 'Havia mate em 1 ou 2 lances.' },
};

const PHASE_NAMES = { [Phase.OPENING]: 'Abertura (até o lance 10)', [Phase.MIDDLEGAME]: 'Meio-jogo', [Phase.ENDGAME]: 'Final' };

/** Que tática o erro envolve, ou null quando nenhuma tem nome certo. */
function tacticOf({ cat: category, sub: detail }) {
  if (category === MistakeCategory.HANGING_PIECE || category === MistakeCategory.FREE_CAPTURE) return category;
  if (category === MistakeCategory.MATE && detail === MISSED_MATE) return 'matep';
  return detail in TACTICS ? detail : null;
}

const entriesOf = games => games.flatMap(game => game.r.errs.map(mistake => ({ game, mistake })));

export const mistakesWithTactic = (games, tactic) => entriesOf(games).filter(({ mistake }) => tacticOf(mistake) === tactic);

export function mistakesPanel({ analyzed, diagnoses, lossByPhase }, { heldBackCount, library }) {
  const analyzeMore = heldBackCount
    ? `<div class="row" style="margin:6px 0 10px">${analyzeMoreButton(heldBackCount)}<span class="muted small">quanto mais partidas, mais confiável</span></div>` : '';
  const content = analyzed.length
    ? smallSampleWarning(analyzed.length, MIN_ANALYZED_GAMES, 'partida analisada', 'partidas analisadas')
      + section('Erros mais comuns', commonMistakesHtml(diagnoses))
      + section('Táticas a treinar', tacticsHtml(analyzed, library))
      + phasesHtml(lossByPhase)
    : '<p class="small">Nenhuma partida deste ritmo foi analisada ainda.</p>';
  return `<div class="panel"><h3>Erros e táticas</h3>${analyzeMore}${content}</div>`;
}

function commonMistakesHtml(diagnoses) {
  if (!diagnoses.length) return '<p class="small">Nenhum erro importante nas partidas analisadas.</p>';
  const occurrences = ({ mistakes, facts }) => mistakes.length || facts.length;
  const sorted = [...diagnoses].sort((a, b) => occurrences(b) - occurrences(a));
  const maximum = occurrences(sorted[0]);
  return sorted.map(diagnosis => {
    const { topic, mistakes, gameIds } = diagnosis;
    const count = occurrences(diagnosis);
    const frequency = mistakes.length
      ? `${pluralize(count, 'vez', 'vezes')} em ${pluralize(gameIds.length, 'partida')}` : pluralize(count, 'partida');
    return `<div class="gerrt"><div><b>${topic.title}</b><span>${frequency}</span></div><p>${topic.description}</p><span class="tbar"><i style="width:${(count / maximum) * 100}%"></i></span></div>`;
  }).join('');
}

function tacticsHtml(games, library) {
  const groups = [...groupBy(entriesOf(games), ({ mistake }) => tacticOf(mistake))].sort((a, b) => b[1].length - a[1].length);
  return groups.length
    ? `<ul class="tlines">${groups.map(([tactic, entries]) => tacticItem(tactic, entries, library)).join('')}</ul>`
    : '<p class="small">Nenhuma tática com nome certo apareceu nas partidas analisadas.</p>';
}

function tacticItem(tactic, entries, library) {
  const { name, description } = TACTICS[tactic];
  const trained = entries.filter(({ game, mistake }) => library.isTrained(game, mistake)).length;
  return `<li><div><b>${name}</b> <span class="muted small">${pluralize(entries.length, 'vez', 'vezes')}</span><br><span class="muted small">${description}${whoseChances(entries)}</span></div><div class="tl-btns">${smallButton(`data-okind="${tactic}"`, `${trained}/${entries.length} · Treinar`)}</div></li>`;
}

function whoseChances(entries) {
  const opponents = entries.filter(({ mistake }) => isOpponentChance(mistake)).length;
  const mine = entries.length - opponents;
  return opponents && mine ? ` ${opponents} do adversário e ${mine} ${mine === 1 ? 'sua que passou' : 'suas que passaram'}.` : '';
}

const phasesHtml = lossByPhase => (lossByPhase
  ? section('Onde você perde terreno', `<p class="muted small" style="margin:0 0 4px">Quanto cada fase pesa na soma dos seus lances ruins.</p>${Object.entries(PHASE_NAMES)
    .map(([phase, name]) => meter(name, lossByPhase[phase], 100, formatPercent(lossByPhase[phase]))).join('')}`) : '');
