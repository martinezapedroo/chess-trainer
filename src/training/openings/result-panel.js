import { byId, onClick } from '../../shared/dom.js';
import { ServiceName, findService } from '../../shared/services.js';
import { pluralize } from '../../shared/text.js';
import { showToast } from '../../shared/toast.js';
import { Mode, setMode } from '../../shell/navigation.js';
import { lineHeaderHtml, lineMovesHtml, lineNameHtml } from './line-panel.js';
import { noteHtml } from './messages.js';
import { Phase, View, continueReview, leaveLine, repeatInPhase, session, startNextLine } from './session.js';

/** Resultado da linha: no painel e, resumido, em um aviso por cima do tabuleiro. */

const overlay = document.createElement('div');
overlay.className = 'tdone-ov';
overlay.hidden = true;
byId('tarrows').parentElement.appendChild(overlay);

export const updateResultOverlay = () => { overlay.hidden = !(session.view === View.DONE && session.isResultOpen); };

function closeOverlay() {
  session.isResultOpen = false;
  updateResultOverlay();
}

export function renderResult(panel) {
  const result = session.phase === Phase.LEARN ? learningResult() : practiceResult();
  const actions = [
    ...result.actions,
    { id: 'tpick', label: 'Escolher outra linha', run: leaveLine },
    session.phase === Phase.PRACTICE && { id: 'tbot', label: 'Jogar contra o bot daqui', run: playAgainstBot },
  ].filter(Boolean);
  byId('tstatus').textContent = `${session.course.name} · linha concluída`;
  panel.innerHTML = `<div class="panel tsess">${lineHeaderHtml()}
    <div class="tdone"><h4>${result.title}</h4><p class="small">${result.body}</p></div>
    <div class="row">${actions.map(action => buttonHtml(action, 'id')).join('')}</div>
    ${lineMovesHtml()}
    <div id="tmiddle" hidden><p class="small" style="margin:16px 0 8px">Há um treino de meio-jogo que começa nesta posição.</p><button class="btn soft" id="tmiddlego">Treinar o plano daqui</button></div></div>`;
  overlay.innerHTML = `<div class="tdone-card"><h4>${result.title}</h4><p><b>${lineNameHtml()}</b></p><p>${result.summary}</p><div class="row">${actions.map(action => buttonHtml(action, 'data-act')).join('')}</div><button class="linkbtn" data-close>Ver o tabuleiro</button></div>`;
  actions.forEach(({ id, run }) => {
    onClick(panel, `#${id}`, run);
    onClick(overlay, `[data-act="${id}"]`, run);
  });
  onClick(panel, '#texit', leaveLine);
  onClick(overlay, '[data-close]', closeOverlay);
  offerMiddlegame();
}

const buttonHtml = ({ id, label, isPrimary }, attribute) =>
  `<button class="btn ${isPrimary ? 'primary' : ''}" ${attribute}="${id}">${label}</button>`;

const planHtml = () => (session.line.plan ? `<br><br><b>Plano a partir daqui:</b> ${noteHtml(session.line.plan)}` : '');

const learningResult = () => ({
  title: 'Linha aprendida!',
  body: `Agora repita a mesma linha <b>sem ajuda</b>. ${planHtml()}`,
  summary: 'Agora repita a linha sem ajuda.',
  actions: [
    { id: 'tpractice', label: 'Praticar esta linha', isPrimary: true, run: () => repeatInPhase(Phase.PRACTICE) },
    { id: 'trelearn2', label: 'Ver de novo', run: () => repeatInPhase(Phase.LEARN) },
  ],
});

function practiceResult() {
  const isPerfect = session.mistakes === 0;
  const { actions, note = '' } = session.queue ? reviewStep(session.queue) : freePracticeStep(isPerfect);
  const advice = isPerfect ? 'Você jogou todos os lances sem ajuda.' : 'Repita até acertar tudo sem erros para marcar como dominada.';
  return {
    title: isPerfect ? 'Perfeito! Linha dominada ✓' : `Linha concluída com ${pluralize(session.mistakes, 'erro')}`,
    body: advice + planHtml() + note,
    summary: isPerfect ? 'Todos os lances certos, sem ajuda.' : 'Repita sem erros para marcar como dominada.',
    actions,
  };
}

const practiceAgain = () => repeatInPhase(Phase.PRACTICE);

function reviewStep({ position, lineIndexes, mistakes }) {
  const total = lineIndexes.length;
  const repeat = { id: 'tagain', label: 'Repetir esta linha', run: practiceAgain };
  if (position + 1 === total) {
    return { actions: [repeat], note: `<br><br><b>Revisão completa:</b> ${total} linhas, ${pluralize(mistakes, 'erro')} no total.` };
  }
  return { actions: [{ id: 'tqnext', label: `Próxima da revisão (${position + 2}/${total})`, isPrimary: true, run: continueReview }, repeat] };
}

const freePracticeStep = isPerfect => ({
  actions: [
    { id: 'tagain', label: 'Repetir', isPrimary: !isPerfect, run: practiceAgain },
    { id: 'tnext', label: 'Próxima linha', isPrimary: isPerfect, run: startNextLine },
  ],
});

function playAgainstBot() {
  const play = findService(ServiceName.PLAY);
  if (!play) {
    showToast('O bot ainda está carregando. Tente de novo em instantes.');
    return;
  }
  const { moves, course, line } = session;
  closeOverlay();
  setMode(Mode.PLAY);
  play.openBotDialog({ sans: [...moves], color: course.color, name: line.name });
  byId('botdlg').scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/** Se houver um exercício de meio-jogo que começa no fim desta linha, mostra o atalho para ele. */
async function offerMiddlegame() {
  const { course, line } = session;
  const middlegame = findService(ServiceName.MIDDLEGAME);
  const exercise = await middlegame?.findExercise(course.id, line.id);
  const box = byId('tmiddle');
  const isStillHere = session.view === View.DONE && session.line === line;
  if (!exercise || !box || !isStillHere) return;
  box.hidden = false;
  byId('tmiddlego').onclick = () => middlegame.openExercise(exercise);
}
