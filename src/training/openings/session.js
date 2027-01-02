import { Chess } from '../../chess/chess.js';
import { findUserMove, gameFromSans } from '../../shared/position.js';
import {
  correctMove, explainedOpponentMove, isMistakeNote, learnedMove, learningIntro, nextMoveInstruction,
  plainOpponentMove, practiceIntro, wrongMoveWhileLearning, wrongMoveWhilePracticing,
} from './messages.js';
import { OpeningProgress } from './progress.js';

/** Regras do treino de aberturas: aprender a linha com ajuda e depois praticar sem ela. */

export const View = Object.freeze({ COURSES: 'courses', COURSE: 'course', SESSION: 'session', DONE: 'done' });
export const Phase = Object.freeze({ LEARN: 'learn', PRACTICE: 'practice' });
export const HintLevel = Object.freeze({ NONE: 0, PIECE: 1, ARROW: 2 });

const Delay = { FIRST_OPPONENT_MOVE: 500, OPPONENT_MOVE: 650, AFTER_LEARNED_MOVE: 250, AFTER_PRACTICED_MOVE: 150, TAKE_BACK: 750 };

export const session = {
  view: View.COURSES,
  course: null,
  line: null,
  lineIndex: -1,
  phase: Phase.LEARN,
  game: new Chess(),
  moves: [],
  ply: 0,
  mistakes: 0,
  attemptsHere: 0,        // erros seguidos no mesmo lance
  hintLevel: HintLevel.NONE,
  isWaiting: false,       // o oponente vai jogar ou o lance errado está voltando
  selected: null,
  lastMove: null,
  wrongSquare: null,
  message: null,
  queue: null,            // revisão das linhas aprendidas: { lineIndexes, position, mistakes }
  isFlipped: false,
  reviewedPly: null,      // lance em exibição ao rever a linha; null = posição atual
  isResultOpen: false,    // aviso de linha concluída por cima do tabuleiro
};

let timer = null;
const listeners = { changed() {}, lineStarted() {}, lineLeft() {} };

/** A tela avisa aqui como quer ser atualizada; o treino não conhece os painéis. */
export const connectSession = implementation => Object.assign(listeners, implementation);

export const progress = new OpeningProgress({
  onReload: () => { if ([View.COURSES, View.COURSE].includes(session.view)) listeners.changed(); },
});

function update(changes) {
  Object.assign(session, changes, { reviewedPly: null });
  listeners.changed();
}

function after(delay, action) {
  clearTimeout(timer);
  timer = setTimeout(action, delay);
}

// ---------- consultas ----------

export const isUserTurn = () => Boolean(session.course) && session.game.turn() === session.course.color;
export const isInLine = () => session.view === View.SESSION || session.view === View.DONE;
export const canPlay = () => session.view === View.SESSION && !session.isWaiting && isUserTurn();
export const canAskHint = () => canPlay() && session.hintLevel < HintLevel.ARROW;

/** O lance da linha que o usuário tem de encontrar agora, ou null se não é hora de jogar. */
export const expectedMove = () => (canPlay() ? new Chess(session.game.fen()).move(session.moves[session.ply]) : null);

/** Posição que identifica a abertura: os lances que todas as linhas do curso têm em comum. */
export function commonPosition(course) {
  const [first, ...others] = course.lines.map(line => line.moves.split(' '));
  const firstDifference = first.findIndex((san, index) => others.some(moves => moves[index] !== san));
  return gameFromSans(firstDifference < 0 ? first : first.slice(0, firstDifference));
}

function noteOf(ply) {
  const { line, course, moves } = session;
  return line.notes?.[ply] || course.base?.[moves.slice(0, ply).join(' ')] || '';
}

// ---------- escolher a linha ----------

export function openCourse(course) {
  clearTimeout(timer);
  update({ course, view: View.COURSE, queue: null, game: commonPosition(course), lastMove: null, selected: null, isFlipped: course.color === 'b' });
}

export const showCourses = () => update({ view: View.COURSES, course: null });

export function leaveLine() {
  clearTimeout(timer);
  update({ view: View.COURSE, queue: null, game: commonPosition(session.course), lastMove: null, selected: null, wrongSquare: null });
  listeners.lineLeft();
}

export const learnLine = lineIndex => {
  session.queue = null;
  startLine(lineIndex, Phase.LEARN);
};

export const practiceLine = lineIndex => {
  session.queue = null;
  startLine(lineIndex, Phase.PRACTICE);
};

export const restartLine = () => startLine(session.lineIndex, session.phase);
export const repeatInPhase = phase => startLine(session.lineIndex, phase);

/** A próxima linha que ainda não foi dominada; quando todas foram, simplesmente a seguinte. */
export function startNextLine() {
  const { course, lineIndex } = session;
  const total = course.lines.length;
  const following = course.lines.map((_, offset) => (lineIndex + 1 + offset) % total);
  const next = following.find(index => !progress.of(course, course.lines[index]).mastered) ?? following[0];
  const isLearned = progress.of(course, course.lines[next]).learned;
  startLine(next, isLearned ? Phase.PRACTICE : Phase.LEARN);
}

export function startReview() {
  const { course } = session;
  const learned = course.lines.map((_, index) => index).filter(index => progress.of(course, course.lines[index]).learned);
  if (!learned.length) return;
  session.queue = { lineIndexes: shuffle(learned), position: 0, mistakes: 0 };
  startLine(session.queue.lineIndexes[0], Phase.PRACTICE);
}

export function continueReview() {
  const { queue } = session;
  queue.position++;
  startLine(queue.lineIndexes[queue.position], Phase.PRACTICE);
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// ---------- jogar a linha ----------

function startLine(lineIndex, phase) {
  clearTimeout(timer);
  const { course } = session;
  const line = course.lines[lineIndex];
  Object.assign(session, {
    view: View.SESSION, line, lineIndex, phase,
    game: new Chess(), moves: line.moves.split(' '), ply: 0,
    mistakes: 0, lastMove: null, wrongSquare: null, isWaiting: false,
    isFlipped: course.color === 'b',
    message: phase === Phase.LEARN ? learningIntro : practiceIntro,
  });
  advance();
  listeners.lineStarted();
}

function advance() {
  Object.assign(session, { attemptsHere: 0, hintLevel: HintLevel.NONE, selected: null });
  if (session.ply >= session.moves.length) finishLine();
  else if (isUserTurn()) askUserMove();
  else waitForOpponent();
}

function askUserMove() {
  const { phase, message, moves, ply } = session;
  update(phase === Phase.LEARN ? { message: nextMoveInstruction(moves[ply], noteOf(ply + 1), message) } : {});
}

function waitForOpponent() {
  update({ isWaiting: true });
  after(session.ply === 0 ? Delay.FIRST_OPPONENT_MOVE : Delay.OPPONENT_MOVE, () => {
    const { san } = playLineMove();
    const note = noteOf(session.ply);
    const isExplained = session.phase === Phase.LEARN || isMistakeNote(note);
    session.message = isExplained ? explainedOpponentMove(san, note) : plainOpponentMove(san);
    session.isWaiting = false;
    advance();
  });
}

function playLineMove() {
  const move = session.game.move(session.moves[session.ply]);
  session.lastMove = move;
  session.ply++;
  return move;
}

/** Devolve false quando a peça não pode ir para essa casa. */
export function tryUserMove(from, to) {
  const move = findUserMove(session.game, from, to);
  if (!move) return false;
  session.selected = null;
  if (move.san === session.moves[session.ply]) acceptMove();
  else rejectMove(move);
  return true;
}

function acceptMove() {
  const { san } = playLineMove();
  const isLearning = session.phase === Phase.LEARN;
  update({ wrongSquare: null, message: isLearning ? learnedMove(san, noteOf(session.ply)) : correctMove(san) });
  after(isLearning ? Delay.AFTER_LEARNED_MOVE : Delay.AFTER_PRACTICED_MOVE, advance);
}

function rejectMove({ san, to }) {
  const { game, moves, ply } = session;
  session.attemptsHere++;
  if (session.phase === Phase.PRACTICE) {
    session.mistakes++;
    session.hintLevel = Math.min(HintLevel.ARROW, session.attemptsHere - 1); // 2º erro: a peça; 3º: a seta
    session.message = wrongMoveWhilePracticing(san, session.attemptsHere);
  } else {
    session.message = wrongMoveWhileLearning(san, moves[ply]);
  }
  update({ lastMove: game.move(san), wrongSquare: to, isWaiting: true });
  after(Delay.TAKE_BACK, () => {
    game.undo();
    update({ lastMove: game.history({ verbose: true }).pop() || null, wrongSquare: null, isWaiting: false });
  });
}

/** Uma dica conta como erro: a linha só é dominada sem nenhuma ajuda. */
export function takeHint() {
  session.mistakes++;
  update({ hintLevel: session.hintLevel + 1 });
}

function finishLine() {
  const { course, line, phase, mistakes, queue } = session;
  if (phase === Phase.LEARN) progress.recordLearning(course, line);
  else progress.recordPractice(course, line, mistakes);
  if (queue) queue.mistakes += mistakes;
  update({ view: View.DONE, isResultOpen: true });
}

// ---------- rever os lances já jogados, sem mexer no treino em andamento ----------

const shownPly = () => session.reviewedPly ?? session.ply;

export function canStep(direction) {
  const target = shownPly() + direction;
  return isInLine() && !session.wrongSquare && target >= 0 && target <= session.ply;
}

export function reviewPly(ply) {
  Object.assign(session, { reviewedPly: ply === session.ply ? null : ply, selected: null, isResultOpen: false });
}

export const stepTarget = direction => shownPly() + direction;
