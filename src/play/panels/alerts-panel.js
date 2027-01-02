import { byId } from '../../shared/dom.js';
import { figurineMove } from '../../shared/notation.js';
import { PIECE_NAMES, opponentOf } from '../../shared/pieces.js';
import { escapeHtml } from '../../shared/text.js';
import { hangingPieces } from '../analysis/position-facts.js';
import { scoredMoves } from '../analysis/scored-moves.js';
import { ThreatKind, describeThreat, threatsOf } from '../analysis/threats.js';
import { areHintsBlocked, isMyTurn, isSecretGame, state } from '../state.js';

const MAX_OPPORTUNITIES = 2;
const MIN_FORK_VALUE = 3;
const TACTICAL_REASON = /mate!|Ganha material|garfo/;

const danger = text => ({ level: 'danger', text });
const warning = text => ({ level: 'warn', text });
const chance = text => ({ level: 'chance', text });
const calm = text => ({ level: 'calm', text });

export function renderAlerts() {
  const alerts = state.game.isGameOver() ? [] : currentAlerts();
  byId('alerts').innerHTML = alerts.map(({ level, text }) => `<div class="al al-${level}">${text}</div>`).join('');
}

function currentAlerts() {
  if (isSecretGame() && !state.isHintRevealed) return secretAlerts();
  const alerts = isMyTurn() ? alertsOnMyTurn() : alertsOnOpponentTurn();
  if (alerts.length) return alerts;
  return [calm(isMyTurn()
    ? 'Sem ameaças imediatas. Bom momento para melhorar a posição (veja o plano abaixo).'
    : 'Mova a peça do oponente: as sugestões mostram as respostas mais comuns.')];
}

const secretAlerts = () => [
  ...(isMyTurn() && state.game.inCheck() ? [danger('Você está em xeque.')] : []),
  calm('Ameaças e oportunidades escondidas durante a partida.'),
];

function alertsOnMyTurn() {
  const { game, myColor } = state;
  const threats = threatsOf(game, opponentOf(myColor));
  const loosePieces = hangingPieces(game, myColor).filter(({ square }) => !threats.some(({ move }) => move.to === square));
  return [
    ...(game.inCheck() ? [danger('Você está em xeque: responda (mover o rei, bloquear ou capturar a peça que dá xeque).')] : []),
    ...threats.map(threat => danger(`Ameaça do oponente: ${describeThreat(threat)}`)),
    ...loosePieces.map(({ type, square }) => warning(`Seu ${PIECE_NAMES[type].toLowerCase()} em ${square} está mal defendido.`)),
    ...opportunityAlerts(),
  ];
}

function opportunityAlerts() {
  const opportunities = scoredMoves()
    .filter(({ reasons }) => reasons.some(reason => TACTICAL_REASON.test(reason)))
    .slice(0, MAX_OPPORTUNITIES);
  if (!areHintsBlocked()) {
    return opportunities.map(({ move, reasons }) => chance(`Oportunidade: <b>${figurineMove(move.san)}</b> — ${escapeHtml(reasons[0])}`));
  }
  return opportunities.length ? [chance('Existe uma oportunidade tática nesta posição. Consegue achar?')] : [];
}

function alertsOnOpponentTurn() {
  const { game, myColor } = state;
  return [
    ...threatsOf(game, opponentOf(myColor))
      .filter(({ kind, value }) => kind !== ThreatKind.FORK || value >= MIN_FORK_VALUE)
      .map(threat => danger(`O oponente pode jogar ${describeThreat(threat)}`)),
    ...threatsOf(game, myColor).slice(0, 2).map(threat => chance(`Você ameaça: ${describeThreat(threat)}`)),
  ];
}
