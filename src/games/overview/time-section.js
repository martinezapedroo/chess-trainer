import { pluralize } from '../../shared/text.js';
import { Ending } from '../categories.js';
import { formatNumber, formatPercent, meter, section, smallSampleWarning } from './html.js';

const MIN_GAMES_WITH_CLOCK = 5;
const MIN_WINNING_POSITIONS = 5;
const MAX_TIPS = 2;
const MIN_BAR_SECONDS = 0.1;

const ENDING_PHRASES = {
  [Ending.MATE]: 'por mate', [Ending.TIME]: 'no tempo', [Ending.RESIGNATION]: 'por desistência', [Ending.UNKNOWN]: 'sem motivo informado',
};

const TIPS = [
  {
    applies: ({ mistakes: { total, quick } }) => total >= 5 && quick / total >= 0.4,
    text: 'Boa parte dos erros saiu em lances rápidos. Antes de responder a uma captura ou a um xeque, pare e confira o que o adversário ameaça.',
  },
  {
    applies: ({ remaining: { games, mine, opponent } }) => games >= 3 && mine < opponent - 0.1,
    text: 'Você chega ao lance 20 com menos tempo que o adversário. Gaste menos nos lances sem captura nem xeque.',
  },
  {
    applies: ({ lossesOnTime }) => lossesOnTime >= 2,
    text: 'Teste partidas com acréscimo, como 15+10, até as derrotas no tempo caírem.',
  },
];

export const timeAndResultPanel = ({ time, winning, endings }) => `<div class="panel"><h3>Tempo e resultado</h3>${timeSection(time)}${winningSection(winning)}
    ${section('Como as partidas terminam', `<ul class="gfacts"><li>Vitórias: ${endingsText(endings.wins)}.</li><li>Derrotas: ${endingsText(endings.losses)}.</li></ul>`)}</div>`;

function timeSection(time) {
  if (!time.losses && !time.gamesWithClock) return '';
  const tips = TIPS.filter(({ applies }) => applies(time)).slice(0, MAX_TIPS);
  return section('Gestão de tempo', `${lossesHtml(time)}
      ${time.gamesWithClock ? clockHtml(time) : '<p class="small">Estas partidas não trazem o tempo de cada lance. As buscadas no Chess.com costumam trazer.</p>'}
      ${tips.length ? `<div class="gcase"><b>O que fazer:</b> ${tips.map(({ text }) => text).join(' ')}</div>` : ''}`);
}

function lossesHtml({ losses, lossesOnTime, winsOnTime }) {
  if (!losses) return '';
  const wins = winsOnTime ? ` e ganhou no tempo ${pluralize(winsOnTime, 'vez', 'vezes')}` : '';
  return `<p class="small" style="margin:0 0 8px">Perdeu no tempo <b>${lossesOnTime} de ${pluralize(losses, 'derrota')}</b>${wins}.</p>`;
}

function clockHtml({ secondsByStage, remaining, mistakes, gamesWithClock }) {
  const stages = secondsByStage.filter(({ seconds }) => seconds !== null);
  const slowest = Math.max(MIN_BAR_SECONDS, ...stages.map(({ seconds }) => seconds));
  return `${stages.map(({ name, seconds }) => meter(name, seconds, slowest, `${formatSeconds(seconds)} por lance`)).join('')}
      <ul class="gfacts">${remainingHtml(remaining)}${quickMistakesHtml(mistakes)}</ul>${smallSampleWarning(gamesWithClock, MIN_GAMES_WITH_CLOCK, 'partida com relógio', 'partidas com relógio')}`;
}

const formatSeconds = seconds => `${seconds < 10 ? formatNumber(seconds, 1) : Math.round(seconds)} s`;

const remainingHtml = ({ games, mine, opponent }) => (games
  ? `<li>No lance 20, sobram em média ${formatPercent(mine * 100)} do seu tempo; do adversário, ${formatPercent(opponent * 100)}.</li>` : '');

const quickMistakesHtml = ({ total, quick, lowOnTime }) => (total
  ? `<li>${quick} de ${pluralize(total, 'erro importante', 'erros importantes')} saíram em até 3 segundos${lowOnTime ? `, e ${lowOnTime} com menos de 10% do tempo no relógio` : ''}.</li>` : '');

function winningSection(winning) {
  if (!winning) return section('Posições ganhas', '<p class="small">Aparece quando vitórias e derrotas forem analisadas na mesma proporção.</p>');
  const { total, won } = winning;
  return section('Posições ganhas', total
    ? `${meter('Viraram vitória', won, total, `${won} de ${total}`)}${smallSampleWarning(total, MIN_WINNING_POSITIONS, 'posição ganha', 'posições ganhas')}`
    : '<p class="small">Nenhuma vantagem clara, de 3 peões ou mais, nas partidas analisadas.</p>');
}

const endingsText = endings => endings.map(({ ending, count }) => `${count} ${ENDING_PHRASES[ending]}`).join(', ') || 'nenhuma';
