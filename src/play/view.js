/**
 * O que a partida precisa da tela. As regras do jogo chamam estes métodos sem conhecer os painéis,
 * que são ligados em index.js.
 *
 * board()             tabuleiro inteiro            grades()          notas dos lances (selos e lista)
 * panels()            painéis de texto             engine()          painel e barra do motor
 * controls()          botões e opções              botBar()          faixa da partida com o bot
 * opponentThinking()  aviso enquanto o bot pensa   botGameOver()     resultado da partida com o bot
 * undoMove(ply, san)  desfaz o lance avisado como erro
 */
export const view = {};

export const connectView = implementation => Object.assign(view, implementation);

export function refresh() {
  view.board();
  view.panels();
  view.engine();
}
