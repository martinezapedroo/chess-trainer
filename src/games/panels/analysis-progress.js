import { byId } from '../../shared/dom.js';
import { analysisRun } from '../analysis-run.js';

export const runningHtml = () => `<div style="margin:16px 0 0" role="status"><span class="tc-prog"><span class="tbar" style="max-width:none"><i id="gbar" style="width:0"></i></span></span><div class="row" style="margin-top:6px"><span class="small muted" id="gbart" style="flex:1">Preparando o motor…</span><button class="btn sm" id="gstop">Parar</button></div></div>`;

/** Atualiza a barra sem redesenhar a tela. */
export function showAnalysisProgress() {
  const bar = byId('gbar');
  if (!analysisRun || !bar) return;
  const { finished, total, share } = analysisRun;
  bar.style.width = `${((finished + share) / total) * 100}%`;
  byId('gbart').textContent = total > 1 ? `Analisando a partida ${Math.min(finished + 1, total)} de ${total}` : 'Analisando a partida';
}
