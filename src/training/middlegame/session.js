import { Chess } from '../../chess/chess.js';
import { isAcceptableLoss } from '../../shared/evaluation.js';
import { opponentOf } from '../../shared/pieces.js';
import { findUserMove, moveToUci } from '../../shared/position.js';
import { courseFilter, loadExercises, startingFen } from './exercises.js';
import { alternativeMessage, opponentReplyMessage, planMoveMessage, rightPlanMessage, wrongMoveMessage, wrongPlanMessage } from './messages.js';
import { MiddlegameProgress } from './progress.js';

/** Regras do treino de meio-jogo: escolher o plano e depois jogar os lances dele. */

export const View = Object.freeze({ HOME: 'home', LIST: 'list', EXERCISE: 'puzzle' });
export const Stage = Object.freeze({ IDLE: 'idle', INTRO: 'intro', PLANNING: 'plan', PLAYING: 'play', WAITING: 'wait', DONE: 'done' });

const Delay = { FIRST_OPPONENT_MOVE: 700, OPPONENT_REPLY: 1000, GOOD_ALTERNATIVE: 1500, TAKE_BACK: 1300 };
const MAX_HINTS = 2;
const STAGES_WITH_REVIEW = [Stage.PLANNING, Stage.PLAYING, Stage.DONE];

const noExercise = () => ({
  exercise: null,
  stage: Stage.IDLE,
  sans: [],                // lances já jogados no exercício
  positions: [],           // positions[0] = antes do primeiro lance do adversário
  shownIndex: 0,           // posição em exibição
  turnIndex: 0,            // par em jogo: lance do adversário e resposta do usuário
  plans: [],
  rejectedPlans: [],
  mistakesByTurn: [],
  hintsTaken: 0,
  hintLevel: 0,            // dicas abertas no lance atual: 1 = a peça, 2 = o lance
  message: null,
  selected: null,
  wrongSquare: null,
  tentativePosition: null, // lance fora do plano, mostrado por um instante
});

export const session = {
  view: View.HOME,
  exercises: null,         // null enquanto carregam
  hasFailedToLoad: false,
  filter: null,            // null = todos misturados
  color: 'w',
  isFlipped: false,
  ...noExercise(),
};

let timer = null;
const listeners = { changed() {}, exerciseStarted() {}, planChosen() {}, exerciseLeft() {} };
export const connectSession = implementation => Object.assign(listeners, implementation);

export const progress = new MiddlegameProgress({
  onReload: () => { if (session.view !== View.EXERCISE) listeners.changed(); },
});

function update(changes) {
  Object.assign(session, changes);
  listeners.changed();
}

function after(delay, action) {
  clearTimeout(timer);
  timer = setTimeout(action, delay);
}

// ---------- consultas ----------

const lastIndex = () => session.positions.length - 1;
const currentFen = () => session.positions[lastIndex()].fen;
const currentTurn = () => session.exercise.seq[session.turnIndex];
const sum = numbers => numbers.reduce((total, number) => total + number, 0);

export const currentGame = () => new Chess(currentFen());
export const isAtCurrentPosition = () => session.shownIndex === lastIndex();
export const isReviewing = () => !isAtCurrentPosition() && !session.tentativePosition;
export const canPlay = () => session.stage === Stage.PLAYING && isAtCurrentPosition() && !session.tentativePosition;
export const canAskHint = () => canPlay() && session.hintLevel < MAX_HINTS;
export const planMove = () => currentGame().move(currentTurn().m);
export const wrongMoves = () => sum(session.mistakesByTurn);
export const isPerfect = () => !session.rejectedPlans.length && !wrongMoves() && !session.hintsTaken;
export const filteredExercises = (filter = session.filter) => session.exercises.filter(exercise => !filter || filter.matches(exercise));

// ---------- escolher o exercício ----------

export async function loadOnce() {
  if (session.exercises) return;
  try {
    session.exercises = await loadExercises();
    session.hasFailedToLoad = false;
  } catch (error) {
    console.warn('exercícios de meio-jogo', error);
    session.hasFailedToLoad = true;
  }
}

/** Mostra a tela inicial e, na primeira vez, carrega os exercícios. */
export async function openHome() {
  session.hasFailedToLoad = false;
  listeners.changed();
  if (session.exercises) return;
  await loadOnce();
  if (session.view === View.HOME) listeners.changed();
}

export const showHome = () => update({ view: View.HOME, filter: null });
export const showList = filter => update({ view: View.LIST, filter });

export function startMixed() {
  session.filter = null;
  startNext();
}

export const startNext = () => startExercise(progress.pickNext(filteredExercises(), session.exercise));
export const repeatExercise = () => startExercise(session.exercise);

export function openFromCourse(exercise) {
  session.filter = courseFilter(exercise.c);
  startExercise(exercise);
}

export function resetProgress() {
  progress.reset();
  listeners.changed();
}

export function startExercise(exercise) {
  const fen = startingFen(exercise);
  const color = opponentOf(new Chess(fen).turn());
  update({
    ...noExercise(),
    view: View.EXERCISE,
    stage: Stage.INTRO,
    exercise,
    color,
    isFlipped: color === 'b',
    positions: [{ fen, lastMove: null }],
    plans: shuffle(exercise.plans),
    mistakesByTurn: exercise.seq.map(() => 0),
  });
  listeners.exerciseStarted();
  after(Delay.FIRST_OPPONENT_MOVE, () => {
    playSan(currentTurn().o);
    update({ stage: Stage.PLANNING });
  });
}

const shuffle = items => items
  .map(item => ({ item, order: Math.random() }))
  .sort((a, b) => a.order - b.order)
  .map(({ item }) => item);

export function leaveExercise() {
  clearTimeout(timer);
  update({ ...noExercise(), view: session.filter ? View.LIST : View.HOME, isFlipped: false });
  listeners.exerciseLeft();
}

// ---------- plano e lances ----------

export function choosePlan(index) {
  const plan = session.plans[index];
  if (plan.ok) {
    update({ stage: Stage.PLAYING, shownIndex: lastIndex(), message: rightPlanMessage(plan) });
  } else {
    update({ rejectedPlans: [...session.rejectedPlans, index], message: wrongPlanMessage(plan) });
  }
  listeners.planChosen();
}

/** Devolve false quando a peça não pode ir para essa casa. */
export function tryUserMove(from, to) {
  const move = findUserMove(currentGame(), from, to);
  if (!move) return false;
  Object.assign(session, { selected: null, hintLevel: 0 });
  const uci = moveToUci(move);
  const { ev: evaluations } = currentTurn();
  const best = Math.max(...Object.values(evaluations));
  if (uci === moveToUci(planMove())) followPlan();
  else if (isAcceptableLoss(best, evaluations[uci])) acceptAlternative(move);
  else rejectMove(move, best, evaluations[uci]);
  return true;
}

const showTentatively = ({ after: fen, from, to }) => ({
  stage: Stage.WAITING, tentativePosition: { fen, lastMove: { from, to } },
});

/** Outro lance bom não conta como erro, e o exercício segue pela linha principal. */
function acceptAlternative(move) {
  update({ ...showTentatively(move), message: alternativeMessage(move.san, currentTurn().m) });
  after(Delay.GOOD_ALTERNATIVE, () => {
    session.tentativePosition = null;
    followPlan(move.san);
  });
}

function rejectMove(move, best, played) {
  session.mistakesByTurn[session.turnIndex]++;
  update({ ...showTentatively(move), wrongSquare: move.to, message: wrongMoveMessage(move.san, best, played) });
  after(Delay.TAKE_BACK, () => update({ tentativePosition: null, wrongSquare: null, stage: Stage.PLAYING }));
}

/** O lance do plano entra no tabuleiro; depois de um instante, o adversário responde. */
function followPlan(alternativeSan = null) {
  const turn = currentTurn();
  const message = planMoveMessage(turn, alternativeSan);
  const isLastTurn = session.turnIndex === session.exercise.seq.length - 1;
  playSan(turn.m);
  if (isLastTurn) {
    progress.record(session.exercise, isPerfect());
    update({ stage: Stage.DONE, message });
    return;
  }
  update({ stage: Stage.WAITING, message });
  after(Delay.OPPONENT_REPLY, () => {
    session.turnIndex++;
    const reply = currentTurn().o;
    playSan(reply);
    update({ stage: Stage.PLAYING, message: opponentReplyMessage(message, reply) });
  });
}

function playSan(san) {
  const { from, to, after: fen } = currentGame().move(san);
  session.sans.push(san);
  session.positions.push({ fen, lastMove: { from, to } });
  session.shownIndex = lastIndex();
}

export const takeHint = () =>
  update({ hintsTaken: session.hintsTaken + 1, hintLevel: session.hintLevel + 1, selected: null });

// ---------- voltar e avançar ----------

export function canStep(direction) {
  const target = session.shownIndex + direction;
  return session.view === View.EXERCISE && STAGES_WITH_REVIEW.includes(session.stage)
    && target >= 0 && target <= lastIndex();
}

export const step = direction => { if (canStep(direction)) showPosition(session.shownIndex + direction); };
export const showPosition = index => update({ shownIndex: index, selected: null });
export const returnToCurrentPosition = () => showPosition(lastIndex());
