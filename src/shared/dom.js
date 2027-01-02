const SMALL_SCREEN = matchMedia('(max-width:920px)');

export const BACK_ICON = '<svg class="ic" aria-hidden="true"><use href="#i-prev"/></svg>';

export const byId = id => document.getElementById(id);
export const isSmallScreen = () => SMALL_SCREEN.matches;
export const isTextField = element => /^(TEXTAREA|INPUT|SELECT)$/.test(element.tagName);
export const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

/** Liga o clique de todos os elementos que casam com o seletor. */
export function onClick(container, selector, handler) {
  container.querySelectorAll(selector).forEach(element => {
    element.onclick = () => handler(element);
  });
}

/** Dois cliques no lugar de confirm(), que é bloqueado em páginas incorporadas. */
export function confirmWithSecondClick(button, warning, action) {
  if (!button.dataset.sure) {
    button.dataset.sure = 1;
    button.textContent = warning;
    return;
  }
  action();
}

/** Nas telas pequenas, volta ao topo da página ao trocar de lista. */
export const scrollToTopOnSmallScreen = () => {
  if (isSmallScreen()) scrollTo(0, 0);
};

/** Nas telas pequenas, põe o tabuleiro no topo, para o texto caber logo abaixo dele. */
export function scrollToBoardOnSmallScreen(statusElement) {
  if (isSmallScreen()) statusElement.parentElement.scrollIntoView();
}

/** O mesmo, e no computador volta ao topo se o tabuleiro tiver saído da tela. */
export function scrollToBoard(statusElement) {
  scrollToBoardOnSmallScreen(statusElement);
  if (!isSmallScreen() && statusElement.getBoundingClientRect().top < 0) scrollTo(0, 0);
}

export const progressBar = (done, total) => `<span class="tbar"><i style="width:${(done / total) * 100}%"></i></span>`;
