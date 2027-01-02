import { fetchJson } from '../../shared/fetch-json.js';

/** Para adicionar um tema, gere um JSON no mesmo formato e acrescente um item aqui. */
export const THEMES = [
  {
    id: 'tensao-peoes',
    name: 'Tensão de peões',
    file: 'tactics-tensao-peoes.json?v=2',
    blurb: 'O adversário oferece uma troca de peões. Capturar, avançar ou ignorar?',
    fen: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR',
  },
];

/** As três decisões possíveis. Os códigos são os que estão nos exercícios e no progresso salvo. */
export const Decision = Object.freeze({ CAPTURE: 'c', ADVANCE: 'a', IGNORE: 'i' });

export const DECISIONS = {
  [Decision.CAPTURE]: { name: 'Capturar', past: 'capturou com o peão', infinitive: 'capturar com o peão' },
  [Decision.ADVANCE]: { name: 'Avançar', past: 'avançou o peão', infinitive: 'avançar o peão e deixar a captura de lado' },
  [Decision.IGNORE]: { name: 'Ignorar', past: 'ignorou a troca', infinitive: 'ignorar a troca e jogar outra coisa' },
};

export const ALL_PHASES = 'todas';
const OWN_OPENINGS = 'minhas';
export const PHASES = { [ALL_PHASES]: 'Todas', abertura: 'Abertura', meio: 'Meio-jogo', final: 'Final', [OWN_OPENINGS]: 'Suas aberturas' };
export const LEVELS = { 1: 'Fácil', 2: 'Médio', 3: 'Difícil' };
export const COURSE_NAMES = { kg: 'Gambito do Rei', qg: 'Gambito da Dama', petroff: 'Defesa Petroff', 'quatro-cavalos': 'Quatro Cavalos' };

export function puzzlesOfPhase(puzzles, phase) {
  if (phase === ALL_PHASES) return puzzles;
  if (phase === OWN_OPENINGS) return puzzles.filter(puzzle => puzzle.course);
  return puzzles.filter(puzzle => puzzle.phase === phase);
}

const downloads = new Map();

export function loadPuzzles({ id, file }) {
  if (!downloads.has(id)) {
    const download = fetchJson(file);
    downloads.set(id, download);
    download.catch(() => downloads.delete(id)); // uma falha não pode impedir a próxima tentativa
  }
  return downloads.get(id);
}
