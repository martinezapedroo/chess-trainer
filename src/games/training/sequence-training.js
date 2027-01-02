import { Chess } from '../../chess/chess.js';
import { fromPerspective, winChance } from '../../shared/evaluation.js';
import { findUserMove, gameFromSans, moveFromUci, moveToUci, positionKey, sansFromUciLine } from '../../shared/position.js';
import { wait } from '../../shared/dom.js';
import { explainMove } from '../analysis/explain-move.js';
import { MISSED_MATE } from '../categories.js';
import { enginePool } from '../engine-pool.js';
import { library } from '../library.js';
import { View, lastIndex, refresh, screen, scrollToBoard, showLine } from '../screen.js';
import { byLoss } from '../topics.js';
import {
  answerMessage, checkingMessage, drawMessage, gameMoveMessage, stillWinningMessage, thinkingMessage, unknownMessage, weakMoveMessage,
} from './messages.js';

/**
 * Treino com posições das próprias partidas. Cada exercício é uma sequência: você joga, ele responde o melhor
 * e você continua, até 3 lances ou até o mate.
 */

export const Stage = Object.freeze({ IDLE: 'idle', INTRO: 'intro', PLAYING: 'play', WAITING: 'wait', DONE: 'done' });
export const Comparison = Object.freeze({ SEQUENCE: 'seq', GAME: 'jogo' });

export const MAX_STEPS = 3;
const MAX_MATE_STEPS = 5;
const MAX_HINTS = 2;
const SEARCH_DEPTH = 14;
const Delay = { INTRO: 650, OPPONENT_REPLY: 700, TAKE_BACK: 1500 };

const ACCEPTED_LOSS_ON_FIRST_MOVE = 6;
const ACCEPTED_LOSS_LATER = 8;
const MATE_SCORE = 9990;
const MATE_THRESHOLD = 9000;
const STILL_WINNING = 300;
const LOST_POSITION = -600;
const REPLY_PLIES = 4;
const TARGET_PLIES = 5;

export const exercise = {
  queue: [],                 // [{ game, mistake }]
  index: 0,
  origin: View.HOME,
  stage: Stage.IDLE,
  attempt: 0,                // muda a cada exercício; respostas do motor para um anterior são ignoradas
  startPly: 0,               // posição antes do erro
  turnPly: 0,                // posição em que o usuário tem de jogar
  target: null,              // melhor lance do momento: { uci, san, evaluation, line, isMate }
  stepNumber: 1,
  steps: [],                 // lances achados: { ply, san, reasons, isAlternative, best, evaluation, wasShown }
  firstMove: null,           // como saiu o primeiro lance: { isClean, wasHelped, wasShown }
  mistakes: 0,
  hintLevel: 0,              // 1 = a peça, 2 = o lance
  wasHelped: false,
  isSolutionShown: false,
  isStepShown: false,
  comparison: Comparison.SEQUENCE,
  sequence: [],              // todos os lances, da partida e do exercício, para rever no fim
  message: null,
  selected: null,
  wrongSquare: null,
  tentativePosition: null,
  get entry() { return this.queue[this.index]; },
  get color() { return this.entry.game.color; },
  get isLast() { return this.index === this.queue.length - 1; },
};

let timer = null;

function update(changes) {
  Object.assign(exercise, changes);
  refresh();
}

function after(delay, action) {
  clearTimeout(timer);
  timer = setTimeout(action, delay);
}

// ---------- consultas ----------

const turnFen = () => screen.positions[exercise.turnPly].fen;
export const isAtTurnPosition = () => screen.shownIndex === exercise.turnPly;
export const isReviewing = () => exercise.stage === Stage.PLAYING && !isAtTurnPosition();
export const canPlay = () => screen.view === View.TRAINING && exercise.stage === Stage.PLAYING && isAtTurnPosition();
export const canAskHint = () => canPlay() && exercise.hintLevel < MAX_HINTS;
export const targetMove = () => moveFromUci(turnFen(), exercise.target.uci);

// ---------- começar e sair ----------

/** Treina primeiro o que ainda falta; se já foi tudo treinado, repete tudo. */
export function trainMistakes(entries, origin) {
  const pending = entries.filter(({ game, mistake }) => !library.isTrained(game, mistake));
  const queue = pending.length ? pending : entries;
  if (!queue.length) return;
  Object.assign(exercise, { queue, index: 0, origin });
  startExercise();
}

export const trainFromWorst = (entries, origin) => trainMistakes([...entries].sort(byLoss), origin);

export function startNextExercise() {
  exercise.index++;
  startExercise();
}

export function startExercise() {
  const { game, mistake } = exercise.entry;
  const startPly = mistake.ply - 1;
  showLine(game.sans.slice(0, startPly), Math.max(0, startPly - 1));
  Object.assign(screen, { view: View.TRAINING, isFlipped: game.color === 'b' });
  update({
    stage: Stage.INTRO,
    attempt: exercise.attempt + 1,
    startPly,
    turnPly: startPly,
    target: { uci: mistake.bu, san: mistake.best, evaluation: mistake.b, line: mistake.line, isMate: mistake.sub === MISSED_MATE },
    stepNumber: 1, steps: [], firstMove: null, mistakes: 0, hintLevel: 0, wasHelped: false, isSolutionShown: false, isStepShown: false,
    comparison: Comparison.SEQUENCE, sequence: [], message: null, selected: null, wrongSquare: null, tentativePosition: null,
  });
  scrollToBoard();
  after(Delay.INTRO, () => {
    screen.shownIndex = exercise.turnPly;
    update({ stage: Stage.PLAYING });
  });
}

export function cancelTraining() {
  clearTimeout(timer);
  Object.assign(exercise, { stage: Stage.IDLE, attempt: exercise.attempt + 1, tentativePosition: null, selected: null, wrongSquare: null });
}

// ---------- jogar ----------

/** Devolve false quando a peça não pode ir para essa casa. */
export function tryUserMove(from, to) {
  const move = findUserMove(new Chess(turnFen()), from, to);
  if (!move) return false;
  Object.assign(exercise, { selected: null, hintLevel: 0, tentativePosition: { fen: move.after, last: { from, to } } });
  checkMove(move);
  return true;
}

async function checkMove(move) {
  const { target, entry: { mistake }, stepNumber } = exercise;
  if (moveToUci(move) === target.uci) {
    completeStep(move, { evaluation: target.evaluation, line: target.line });
  } else if (stepNumber === 1 && move.san === mistake.san) {
    rejectMove(move, gameMoveMessage(mistake));
  } else if (new Chess(move.after).isCheckmate()) {
    completeStep(move, { evaluation: 10000, line: [move.san] });
  } else {
    await checkWithEngine(move);
  }
}

async function checkWithEngine(move) {
  const { attempt } = exercise;
  update({ stage: Stage.WAITING, message: checkingMessage(move.san) });
  const answer = await askEngine(move.after);
  if (exercise.attempt !== attempt) return;
  if (!answer) {
    rejectUnevaluated(move);
    return;
  }
  const evaluation = evaluationForUser(answer);
  const reply = sansFromUciLine(move.after, answer.pv, REPLY_PLIES);
  if (isGoodEnough(evaluation)) completeStep(move, { evaluation, line: [move.san, ...reply] });
  else rejectMove(move, explainRejection(move, evaluation, reply));
}

function rejectUnevaluated(move) {
  if (new Chess(move.after).isGameOver()) rejectMove(move, drawMessage(move.san));
  else rejectMove(move, unknownMessage(move.san), { isCounted: false });
}

function isGoodEnough(evaluation) {
  const { target, stepNumber } = exercise;
  if (target.isMate) return evaluation > MATE_THRESHOLD;
  const acceptedLoss = stepNumber === 1 ? ACCEPTED_LOSS_ON_FIRST_MOVE : ACCEPTED_LOSS_LATER;
  return winChance(target.evaluation) - winChance(evaluation) <= acceptedLoss;
}

function explainRejection(move, evaluation, reply) {
  const { target } = exercise;
  if (target.isMate && evaluation > STILL_WINNING) return stillWinningMessage(move.san);
  const [danger] = explainMove(move.after, reply);
  return weakMoveMessage({ san: move.san, replySan: reply[0], danger, evaluation, bestEvaluation: target.evaluation });
}

/** Depois de um instante, devolve a peça para o usuário tentar de novo. */
function rejectMove(move, html, { isCounted = true } = {}) {
  if (isCounted && exercise.stepNumber === 1) exercise.mistakes++;
  update({
    stage: Stage.WAITING,
    wrongSquare: move.to,
    message: { kind: isCounted ? 'bad' : 'info', html: `${isCounted ? '✗ ' : ''}${html} <b>Tente de novo.</b>` },
  });
  after(Delay.TAKE_BACK, () => update({ tentativePosition: null, wrongSquare: null, stage: Stage.PLAYING }));
}

// ---------- motor ----------

async function askEngine(fen) {
  if (enginePool.isEmpty) await enginePool.load();
  if (enginePool.isEmpty) return null;
  const lines = await enginePool.evaluate(fen, { depth: SEARCH_DEPTH, isUrgent: true });
  return lines?.[0] ?? null;
}

function evaluationForUser({ cp, mate }) {
  if (mate == null) return fromPerspective(cp, exercise.color);
  return fromPerspective(mate, exercise.color) > 0 ? MATE_SCORE : -MATE_SCORE;
}

// ---------- seguir a sequência ----------

/** line: o lance jogado e a continuação do motor. */
async function completeStep(move, { evaluation, line }) {
  const { attempt, stepNumber, target } = exercise;
  recordStep(move, evaluation, line);
  if (stepNumber === 1) recordFirstMove();
  showLine([...screen.sans.slice(0, exercise.turnPly), move.san], exercise.turnPly + 1);
  Object.assign(exercise, { tentativePosition: null, hintLevel: 0 });

  const isLastStep = stepNumber >= (target.isMate ? MAX_MATE_STEPS : MAX_STEPS);
  if (isLastStep || new Chess(move.after).isGameOver()) {
    finishExercise();
    return;
  }
  const { reasons } = exercise.steps[stepNumber - 1];
  update({ stage: Stage.WAITING, message: thinkingMessage(move.san, reasons) });
  scrollToBoard();
  const next = await findNextTurn(move.after, line[1], () => exercise.attempt !== attempt);
  if (exercise.attempt !== attempt) return;
  if (next?.replySan) showLine([...screen.sans, next.replySan], screen.sans.length + 1);
  if (!next?.target) {
    finishExercise();
    return;
  }
  const message = answerMessage({ san: move.san, reasons, replySan: next.replySan, isMate: target.isMate });
  update({ stepNumber: stepNumber + 1, target: next.target, turnPly: screen.sans.length, stage: Stage.PLAYING, message });
  scrollToBoard();
}

function recordStep(move, evaluation, line) {
  const { target, turnPly, isStepShown } = exercise;
  exercise.steps.push({
    ply: turnPly + 1,
    san: move.san,
    reasons: explainMove(turnFen(), line),
    isAlternative: moveToUci(move) !== target.uci,
    best: target.san,
    evaluation,
    wasShown: isStepShown,
  });
  exercise.isStepShown = false;
}

/** O exercício conta como treinado quando o primeiro lance sai sem dica; errar antes de acertar não impede. */
function recordFirstMove() {
  const { mistakes, wasHelped, isSolutionShown, entry } = exercise;
  exercise.firstMove = { isClean: !mistakes && !wasHelped, wasHelped, wasShown: isSolutionShown };
  library.recordTraining(entry.game, entry.mistake, exercise.firstMove);
}

/**
 * Resposta do adversário e o melhor lance seguinte: { replySan, target }.
 * target é null quando a partida acaba com a resposta; devolve null quando não há o que continuar treinando.
 */
async function findNextTurn(fen, plannedReply, isOutdated) {
  const replySan = plannedReply ?? await findReply(fen);
  if (!replySan || isOutdated()) return null;
  const game = gameFromSans([replySan], fen);
  if (game.isGameOver()) return { replySan, target: null };
  const [answer] = await Promise.all([askEngine(game.fen()), wait(Delay.OPPONENT_REPLY)]);
  if (!answer || isOutdated()) return null;
  const evaluation = evaluationForUser(answer);
  const line = sansFromUciLine(game.fen(), answer.pv, TARGET_PLIES);
  if (!isWorthContinuing(game.fen(), line, evaluation)) return null;
  return { replySan, target: { uci: answer.pv[0], san: line[0], evaluation, line, isMate: evaluation > MATE_THRESHOLD } };
}

async function findReply(fen) {
  const answer = await askEngine(fen);
  return answer && sansFromUciLine(fen, answer.pv, 1)[0];
}

/** Não pede lances em posição perdida, lances que só desfazem o anterior, nem um terceiro lance sem razão concreta. */
function isWorthContinuing(fen, line, evaluation) {
  if (evaluation < LOST_POSITION) return false;
  if (exercise.target.isMate) return true;
  const nextPosition = positionKey(gameFromSans([line[0]], fen).fen());
  const undoesPrevious = exercise.steps.some(({ ply }) => positionKey(screen.positions[ply].fen) === nextPosition);
  return !undoesPrevious && (exercise.steps.length === 1 || explainMove(fen, line).length > 0);
}

// ---------- ajuda e fim ----------

export const takeHint = () => update({ wasHelped: true, hintLevel: exercise.hintLevel + 1, selected: null });

export function revealMove() {
  const { target, stepNumber } = exercise;
  if (stepNumber === 1) Object.assign(exercise, { wasHelped: true, isSolutionShown: true });
  exercise.isStepShown = true;
  completeStep(targetMove(), { evaluation: target.evaluation, line: target.line });
}

export function finishExercise() {
  screen.shownIndex = Math.min(exercise.startPly + 1, lastIndex());
  update({
    attempt: exercise.attempt + 1, stage: Stage.DONE, comparison: Comparison.SEQUENCE, sequence: screen.sans, tentativePosition: null,
  });
  scrollToBoard();
}

/** No fim: alterna entre a sequência treinada e o que acontecia depois do lance da partida. */
export function compareWith(comparison) {
  const { entry: { game, mistake }, startPly, sequence } = exercise;
  const sans = comparison === Comparison.SEQUENCE ? sequence : [...game.sans.slice(0, startPly), mistake.san, ...mistake.rep];
  showLine(sans, startPly + 1);
  update({ comparison });
  scrollToBoard();
}

// ---------- voltar e avançar ----------

export function canStepInTraining(direction) {
  const target = screen.shownIndex + direction;
  const limits = { [Stage.PLAYING]: exercise.turnPly, [Stage.DONE]: lastIndex() };
  return target >= 0 && target <= (limits[exercise.stage] ?? -1);
}

export function stepInTraining(direction) {
  screen.shownIndex += direction;
  update({ selected: null });
}

export function returnToTurnPosition() {
  screen.shownIndex = exercise.turnPly;
  refresh();
}
