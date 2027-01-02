import { byId, onClick } from '../shared/dom.js';
import { pieceClass, pieceSymbol } from '../shared/pieces.js';
import { PALETTES, PIECE_SETS, paletteById } from './options.js';
import { drawPiece, loadPieceSet } from './piece-sets.js';
import { appearance } from './preferences.js';
import { SOUNDS, playMoveSound } from './sounds.js';

const CAPTURE_DEMO_DELAY_MS = 450;
let elements = null;
let applyAppearance = () => {};

/** onChange: aplica ao site a aparência recém-escolhida. */
export function createAppearancePanel(onChange) {
  applyAppearance = onChange;
  elements = mount();
  bindOpening();
  renderAppearancePanel();
}

function mount() {
  const wrapper = document.createElement('div');
  wrapper.className = 'look-wrap';
  wrapper.innerHTML = '<button class="btn look-btn" id="lookbtn" aria-expanded="false" aria-controls="lookpop"><span class="sw"></span>Aparência</button><div class="look-back" id="lookback" hidden></div><div class="look-pop" id="lookpop" role="dialog" aria-label="Aparência" hidden></div>';
  byId('header-actions').appendChild(wrapper);
  return { wrapper, button: byId('lookbtn'), panel: byId('lookpop'), backdrop: byId('lookback') };
}

function setOpen(isOpen) {
  const { button, panel, backdrop } = elements;
  panel.hidden = !isOpen;
  backdrop.hidden = !isOpen;
  button.setAttribute('aria-expanded', String(isOpen));
  document.body.classList.toggle('look-open', isOpen);
}

function closeAndFocusButton() {
  setOpen(false);
  elements.button.focus();
}

function bindOpening() {
  const { wrapper, button, panel, backdrop } = elements;
  button.onclick = event => {
    event.stopPropagation();
    const willOpen = panel.hidden;
    setOpen(willOpen);
    if (!willOpen) return;
    renderAppearancePanel();
    panel.scrollTop = 0;
  };
  backdrop.onclick = () => setOpen(false); // elemento próprio: o iPhone não envia cliques em áreas vazias da página
  panel.addEventListener('click', event => event.stopPropagation());
  document.addEventListener('click', event => {
    if (!panel.hidden && !wrapper.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) closeAndFocusButton();
  });
}

const optionButton = (attribute, { id }, selectedId, content) =>
  `<button class="look-opt ${id === selectedId ? 'on' : ''}" data-${attribute}="${id}" aria-pressed="${id === selectedId}">${content}</button>`;

const description = text => `<span style="color:var(--muted)">${text}</span>`;
const colorCells = colors => colors.map(color => `<i style="background:${color}"></i>`).join('');

function paletteOption(palette) {
  const cells = Array.from({ length: 16 }, (_, index) => ((Math.floor(index / 4) + (index % 4)) % 2 ? palette.dark : palette.light));
  return optionButton('pal', palette, appearance.paletteId, `<span class="look-mini">${colorCells(cells)}</span>${palette.name}`);
}

function pieceSetOption(pieceSet, background) {
  const sample = [['n', 'w'], ['q', 'b'], ['b', 'w']].map(([type, color]) => `<span class="${pieceClass(color)}">${pieceSymbol(type)}</span>`).join('');
  return optionButton('set', pieceSet, appearance.pieceSetId, `
      <span class="look-pcs" data-preview="${pieceSet.id}" style="background:${background}">${sample}</span><b>${pieceSet.name}</b>${description(pieceSet.description)}`);
}

const soundOption = sound => optionButton('snd', sound, appearance.soundId, `<b>${sound.name}</b>${description(sound.description)}`);

export function renderAppearancePanel() {
  const { light, dark } = paletteById(appearance.paletteId);
  const { button, panel } = elements;
  button.querySelector('.sw').innerHTML = colorCells([light, dark, dark, light]);
  panel.innerHTML = `<div class="look-head"><b>Aparência</b><button class="btn sm" id="lookclose">Fechar</button></div><h4>Cores do tabuleiro</h4><div class="look-grid">${PALETTES.map(paletteOption).join('')}</div>
    <h4>Peças</h4><div class="look-sets">${PIECE_SETS.map(pieceSet => pieceSetOption(pieceSet, light)).join('')}</div>
    <h4 style="margin-top:20px">Som dos lances</h4><div class="look-sets">${SOUNDS.map(soundOption).join('')}</div>
    <p class="look-note" style="margin-top:6px">Clique num som para ouvir um lance e uma captura.</p>
    <h4 style="margin-top:20px">Lances</h4><div class="row"><label class="tog"><input type="checkbox" id="lk-sound" ${appearance.isSoundOn ? 'checked' : ''}> Som das peças</label><label class="tog"><input type="checkbox" id="lk-anim" ${appearance.isAnimationOn ? 'checked' : ''}> Animação</label></div>
    <p class="look-note">A escolha vale para todos os tabuleiros e fica salva neste navegador. Peças Clássicas: CC BY-SA 3.0 (Wikimedia, Cburnett). Staunty: CC BY-NC-SA 4.0 (Lichess).</p>`;
  drawPreviews(panel);
  bindOptions(panel);
}

function drawPreviews(panel) {
  PIECE_SETS.filter(({ file }) => file).forEach(async pieceSet => {
    const preview = panel.querySelector(`[data-preview="${pieceSet.id}"]`);
    if (await loadPieceSet(pieceSet)) preview.querySelectorAll('.pc').forEach(piece => drawPiece(piece, pieceSet.id));
  });
}

function bindOptions(panel) {
  onClick(panel, '#lookclose', closeAndFocusButton);
  onClick(panel, '[data-pal]', ({ dataset }) => {
    appearance.choosePalette(dataset.pal);
    applyAppearance();
    renderAppearancePanel();
  });
  onClick(panel, '[data-set]', ({ dataset }) => {
    appearance.choosePieceSet(dataset.set);
    applyAppearance();
    renderAppearancePanel();
  });
  onClick(panel, '[data-snd]', ({ dataset }) => {
    appearance.chooseSound(dataset.snd);
    renderAppearancePanel();
    playMoveSound(false);
    setTimeout(() => playMoveSound(true), CAPTURE_DEMO_DELAY_MS);
  });
  byId('lk-sound').onchange = ({ target }) => {
    appearance.setSoundOn(target.checked);
    if (target.checked) playMoveSound(false);
  };
  byId('lk-anim').onchange = ({ target }) => appearance.setAnimationOn(target.checked);
}
