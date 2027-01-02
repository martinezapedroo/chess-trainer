/** Os painéis mudam de tamanho a cada lance; a página guarda a maior altura para não pular. */
export function keepPageHeightStable(element) {
  element.style.overflowAnchor = 'none';
  let tallest = 0;
  let windowWidth = innerWidth;

  const keepTallest = () => {
    if (element.offsetHeight <= tallest) return;
    tallest = element.offsetHeight;
    element.style.minHeight = `${tallest}px`;
  };

  new MutationObserver(keepTallest).observe(element, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', () => {
    if (innerWidth === windowWidth) return;
    windowWidth = innerWidth;
    tallest = 0;
    element.style.minHeight = '';
    keepTallest();
  });
  keepTallest();
}
