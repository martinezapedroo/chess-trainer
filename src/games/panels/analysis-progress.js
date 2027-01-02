import { byId } from '../../shared/dom.js';
import { analysisRun } from '../analysis-run.js';

/** Atualiza a barra sem redesenhar a tela. */
export function showAnalysisProgress() {
  const bar = byId('gbar');
  if (!analysisRun || !bar) return;
  const { finished, total, share } = analysisRun;
  bar.style.width = `${((finished + share) / total) * 100}%`;
  byId('gbart').textContent = total > 1 ? `Analisando a partida ${Math.min(finished + 1, total)} de ${total}` : 'Analisando a partida';
}
