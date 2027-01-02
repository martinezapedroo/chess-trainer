/** Cores das setas de cada tabuleiro: seu lance, adversário, motor e sugestão sob o mouse. */
const arrows = (own, opponent, engine, hover) => ({ own, opponent, engine, hover });

export const PALETTES = [
  { id: 'salvia', name: 'Sálvia', light: '#ece6d6', dark: '#86a07a', arrows: arrows('#08803c', '#1c56b0', '#f05a00', '#ffc400') },
  { id: 'marrom', name: 'Marrom clássico', light: '#f0d9b5', dark: '#b58863', arrows: arrows('#16a34a', '#1f5fd1', '#ff4d00', '#ffd500') },
  { id: 'torneio', name: 'Verde torneio', light: '#eeeed2', dark: '#769656', arrows: arrows('#057a37', '#1a4fb5', '#ff5a00', '#ffd000') },
  { id: 'azul', name: 'Azul gelo', light: '#dee3e6', dark: '#8ca2ad', arrows: arrows('#11943f', '#0f3a8a', '#ff5a00', '#ffc400') },
  { id: 'madeira', name: 'Madeira', light: '#e8c99b', dark: '#a8743f', arrows: arrows('#139c45', '#1d58c9', '#e0301e', '#ffe14d') },
  { id: 'marmore', name: 'Mármore', light: '#e6e6e2', dark: '#9a9a94', arrows: arrows('#0f9442', '#1f5fd1', '#ff5a00', '#ffc400') },
  { id: 'lavanda', name: 'Lavanda', light: '#e9e3f2', dark: '#9b86bd', arrows: arrows('#0b8a3e', '#123f96', '#ff5a00', '#ffc400') },
  { id: 'oceano', name: 'Oceano', light: '#d9e8ee', dark: '#4f7f93', arrows: arrows('#1fb85c', '#0a2557', '#ff6a00', '#ffd000') },
];

/** file: desenho das peças em SVG; sem ele, as peças são caracteres de texto. */
export const PIECE_SETS = [
  { id: 'classicas', name: 'Clássicas', description: 'estilo Lichess/Wikipedia', file: 'pieces-classicas.svg' },
  { id: 'staunty', name: 'Staunty', description: 'modernas, arredondadas', file: 'pieces-staunty.svg' },
  { id: 'simbolos', name: 'Símbolos', description: 'caracteres de texto', file: null },
];

const findById = (options, id, fallbackIndex) => options.find(option => option.id === id) || options[fallbackIndex];

export const paletteById = id => findById(PALETTES, id, 0);
export const pieceSetById = id => findById(PIECE_SETS, id, 1);
