import { Chess } from '../../chess/chess.js';
import { isAcceptableLoss } from '../../shared/evaluation.js';
import { opponentOf } from '../../shared/pieces.js';
import { findUserMove, moveToUci } from '../../shared/position.js';
import { explainMistake, mistakeMessage, punishingReply, solutionMessage, successMessage } from './messages.js';
import { TacticsProgress } from './progress.js';
import { ALL_PHASES, Decision, loadPuzzles, puzzlesOfPhase } from './themes.js';

/** Regras do treino de táticas: um lance certo por exercício, com a decisão por trás dele. */

export const View = Object.freeze({ THEMES: 'themes', HOME: 'home', PUZZLE: 'puzzle' });
export const Stage = Object.freeze({ IDLE: 'idle', INTRO: 'intro', PLAYING: 'play', REJECTED: 'wait', SOLVED: 'solved' });

const Delay = { OPPONENT_MOVE: 600, TAKE_BACK: 1100, TAKE_BACK_WITH_REPLY: 1800 };
const MAX_HINTS = 2;
const BEFORE_OFFER = -1;
const AFTER_SOLUTION = 1;

export const session = {
  view: View.THEMES,
  theme: null,
  puzzles: null,         // null enquanto carregam
  hasFailedToLoad: false,
  phase: ALL_PHASES,

  puzzle: null,
  game: null,
  color: 'w',
  stage: Stage.IDLE,
  isFirstAttempt: true,
  hints: 0,
  playedGoodAlternative: false,
  message: null,
  selected: null,
  lastMove: null,
  wrongSquare: null,
  isFlipped: false,
  reply: null,           // resposta do adversário ao lance errado, mostrada com seta
  isPeeking: false,      // antes de resolver: vendo a posição anterior à oferta
  shownLine: null,       // depois de resolver: { decision, sans, position }; posição -1 = antes da oferta
};

let timer = null;
const listeners = { changed() {}, puzzleStarted() {}, puzzleLeft() {} };
export const connectSession = implementation => Object.assign(listeners, implementation);

export const progress = new TacticsProgress({
  onReload: () => { if (session.view !== View.PUZZLE) listeners.changed(); },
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

export const isSolving = () => session.view === View.PUZZLE && session.stage === Stage.PLAYING;
export const canAskHint = () => isSolving() && session.hints < MAX_HINTS;
export const mainLine = puzzle => puzzle.lines[puzzle.cat];
export const currentPuzzles = () => puzzlesOfPhase(session.puzzles, session.phase);

/** Posição depois do lance em que o adversário oferece a troca: a que o usuário tem de resolver. */
export function offeredPosition(puzzle) {
  const game = new Chess(puzzle.fen);
  const offer = game.move(puzzle.last);
  return { game, offer };
}

// ---------- temas ----------

export async function openTheme(theme) {
  update({ theme, view: View.HOME, game: new Chess(), lastMove: null, puzzle: null, puzzles: null, hasFailedToLoad: false });
  const result = await loadPuzzles(theme).then(puzzles => ({ puzzles }), () => ({ hasFailedToLoad: true }));
  if (session.theme === theme) update(result);
}

export const showThemes = () => update({ view: View.THEMES, theme: null });
export const choosePhase = phase => update({ phase });

export function resetProgress() {
  progress.reset(session.theme);
  listeners.changed();
}

// ---------- exercício ----------

export const startNextPuzzle = () =>
  startPuzzle(progress.pickNext(session.theme, currentPuzzles(), session.puzzle));

export const repeatPuzzle = () => startPuzzle(session.puzzle);

function startPuzzle(puzzle) {
  const game = new Chess(puzzle.fen);
  const color = opponentOf(game.turn());
  update({
    view: View.PUZZLE, stage: Stage.INTRO, puzzle, game, color,
    isFlipped: color === 'b', isFirstAttempt: true, hints: 0, playedGoodAlternative: false, message: null,
    shownLine: null, isPeeking: false, selected: null, lastMove: null, wrongSquare: null, reply: null,
  });
  listeners.puzzleStarted();
  after(Delay.OPPONENT_MOVE, letUserTry);
}

export function leavePuzzle() {
  clearTimeout(timer);
  update({
    view: View.HOME, stage: Stage.IDLE, puzzle: null, game: new Chess(), lastMove: null,
    shownLine: null, isPeeking: false, isFlipped: false, selected: null, wrongSquare: null, reply: null,
  });
  listeners.puzzleLeft();
}

function setUpOfferedPosition() {
  const { game, offer } = offeredPosition(session.puzzle);
  Object.assign(session, { game, lastMove: offer, selected: null, wrongSquare: null, shownLine: null, reply: null });
}

function letUserTry() {
  setUpOfferedPosition();
  update({ stage: Stage.PLAYING });
}

/** Só a primeira tentativa conta; pedir ajuda também a gasta. */
function recordFirstAttempt(isCorrect, chosenDecision = null) {
  if (!session.isFirstAttempt) return;
  session.isFirstAttempt = false;
  progress.record(session.theme, session.puzzle, { isCorrect, chosenDecision });
}

function decisionOf(move, puzzle) {
  if (move.piece !== 'p') return Decision.IGNORE;
  if (move.captured === 'p') return Decision.CAPTURE;
  return !move.captured && puzzle.fronts.includes(move.from) ? Decision.ADVANCE : Decision.IGNORE;
}

/** Devolve false quando a peça não pode ir para essa casa. */
export function tryUserMove(from, to) {
  const { puzzle } = session;
  const move = findUserMove(session.game, from, to);
  if (!move) return false;
  const uci = moveToUci(move);
  const decision = decisionOf(move, puzzle);
  const isBest = uci === mainLine(puzzle).uci;
  const isGoodAlternative = decision === puzzle.cat
    && isAcceptableLoss(Math.max(...Object.values(puzzle.evals)), puzzle.evals[uci]);
  Object.assign(session, { selected: null, lastMove: session.game.move(move.san) });
  if (isBest || isGoodAlternative) acceptMove(move, decision, isBest);
  else rejectMove(move, decision);
  return true;
}

function acceptMove({ san }, decision, isBest) {
  recordFirstAttempt(true, decision);
  update({
    stage: Stage.SOLVED,
    playedGoodAlternative: !isBest,
    message: successMessage(san, isBest, mainLine(session.puzzle).pv[0]),
  });
}

function rejectMove(move, decision) {
  const { puzzle, game } = session;
  recordFirstAttempt(false, decision);
  const reply = punishingReply(puzzle, move, game.fen());
  const offeredPawn = puzzle.last.slice(2, 4);
  update({
    stage: Stage.REJECTED,
    wrongSquare: move.to,
    reply,
    message: mistakeMessage({
      san: move.san,
      decision,
      isDecisionRight: decision === puzzle.cat,
      tookWithPiece: move.piece !== 'p' && move.to === offeredPawn && Boolean(move.captured),
      explanation: explainMistake(puzzle, move, reply),
    }),
  });
  after(reply ? Delay.TAKE_BACK_WITH_REPLY : Delay.TAKE_BACK, letUserTry);
}

export function takeHint() {
  recordFirstAttempt(false);
  update({ hints: session.hints + 1, isPeeking: false });
}

export function revealSolution() {
  const [san] = mainLine(session.puzzle).pv;
  recordFirstAttempt(false);
  setUpOfferedPosition();
  update({
    isPeeking: false, lastMove: session.game.move(san), stage: Stage.SOLVED,
    playedGoodAlternative: false, message: solutionMessage(san),
  });
}

// ---------- voltar e avançar ----------

export function showLine(decision, position) {
  const { puzzle } = session;
  const sans = puzzle.lines[decision].pv;
  setUpOfferedPosition();
  if (position === BEFORE_OFFER) Object.assign(session, { game: new Chess(puzzle.fen), lastMove: null });
  sans.slice(0, Math.max(0, position)).forEach(san => { session.lastMove = session.game.move(san); });
  update({ shownLine: { decision, sans, position } });
}

/** Antes de resolver, só a oferta do adversário; depois, a linha escolhida. */
const STEPPERS = {
  [Stage.PLAYING]: {
    canStep: direction => session.isPeeking === (direction > 0),
    step: direction => update({ isPeeking: direction < 0, selected: null }),
  },
  [Stage.REJECTED]: { canStep: direction => direction < 0, step: () => { clearTimeout(timer); letUserTry(); } },
  [Stage.SOLVED]: { canStep: canStepThroughLine, step: stepThroughLine },
};

export const canStep = direction =>
  session.view === View.PUZZLE && Boolean(STEPPERS[session.stage]?.canStep(direction));

export const step = direction => { if (canStep(direction)) STEPPERS[session.stage].step(direction); };

const linePosition = () => session.shownLine?.position ?? AFTER_SOLUTION;
const lineDecision = () => session.shownLine?.decision ?? session.puzzle.cat;

function canStepThroughLine(direction) {
  const target = linePosition() + direction;
  return target >= BEFORE_OFFER && target <= session.puzzle.lines[lineDecision()].pv.length;
}

function stepThroughLine(direction) {
  // quem acertou com outro lance bom vê primeiro o lance da linha principal
  const isFirstLook = !session.shownLine && direction > 0 && session.playedGoodAlternative;
  showLine(lineDecision(), isFirstLook ? AFTER_SOLUTION : linePosition() + direction);
}
