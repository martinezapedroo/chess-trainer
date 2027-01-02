import { FAMILY_NAMES } from '../../data/opening-names.js';
import { OPENING_PLANS } from '../../data/opening-plans.js';

const FIXED_TRANSLATIONS = {
  'Exchange Variation': 'Variante das Trocas', 'Advance Variation': 'Variante do Avanço', 'Main Line': 'Linha principal',
  'Classical Variation': 'Variante Clássica', 'Closed': 'Fechada', 'Open': 'Aberta', 'Modern Variation': 'Variante Moderna',
  'Accepted': 'Aceito', 'Declined': 'Recusado', 'Closed Variation': 'Variante Fechada', 'Open Variation': 'Variante Aberta',
  'Normal Variation': 'Variante Normal', 'Symmetrical Variation': 'Variante Simétrica', 'English Attack': 'Ataque Inglês',
  'Yugoslav Attack': 'Ataque Iugoslavo', 'Austrian Attack': 'Ataque Austríaco', 'Berlin Wall': 'Muro de Berlim',
};

const SUFFIX_TRANSLATIONS = {
  Variation: 'Variante', Attack: 'Ataque', Defense: 'Defesa', Defence: 'Defesa', Countergambit: 'Contragambito',
  Gambit: 'Gambito', System: 'Sistema', Trap: 'Armadilha', Line: 'Linha',
};

const FIRST_MOVE_NAMES = {
  e4: 'Abertura do Peão do Rei (1.e4)', d4: 'Abertura do Peão da Dama (1.d4)', c4: 'Abertura Inglesa (1.c4)',
  Nf3: 'Abertura Réti/Zukertort (1.Nf3)', f4: 'Abertura Bird (1.f4)', b3: 'Ataque Nimzo-Larsen (1.b3)', g3: 'Abertura Húngara (1.g3)',
  Nc3: 'Abertura Van Geet (1.Nc3)', b4: 'Abertura Polonesa (1.b4)', e3: "Abertura Van't Kruijs (1.e3)", d3: 'Abertura Mieses (1.d3)',
};

const IS_BLACK_DEFENSE = /Defen[sc]e|Declined|Accepted|Countergambit/;

/** 'Família: variante, subvariante' → { family, segments }. */
function splitName(name) {
  const [family, variation] = name.split(': ');
  return { family, segments: variation ? variation.split(', ') : [] };
}

function translateSegment(segment) {
  if (FIXED_TRANSLATIONS[segment]) return FIXED_TRANSLATIONS[segment];
  const match = /^(.*) (\w+)$/.exec(segment);
  const translation = match && SUFFIX_TRANSLATIONS[match[2]];
  return translation ? `${translation} ${match[1]}` : segment;
}

const translateFamily = family => FAMILY_NAMES[family]
  || translateSegment(family).replace(/^(.*) Opening$/, 'Abertura $1').replace(/^(.*) Game$/, 'Partida $1');

export function translateOpening(name) {
  const { family, segments } = splitName(name);
  return { family: translateFamily(family), variation: segments.map(translateSegment).join(', ') };
}

/** O que cada lado está jogando, a partir do nome da abertura. */
export function namesBySide(name, firstMove) {
  const { family, segments } = splitName(name);
  return IS_BLACK_DEFENSE.test(family)
    ? { white: whiteSystemAgainstDefense(family, segments, firstMove), black: translateFamily(family) }
    : openingAndReply(family, segments);
}

const withAttack = (name, attack) => (attack ? `${name} — ${translateSegment(attack)}` : name);

function whiteSystemAgainstDefense(family, segments, firstMove) {
  const attack = segments.find(segment => /Attack|System|Gambit/.test(segment) && !/Countergambit/.test(segment));
  if (/^Queen's Gambit/.test(family)) return withAttack('Gambito da Dama', attack);
  if (/^King's Gambit/.test(family)) return withAttack('Gambito do Rei', attack);
  return withAttack(FIRST_MOVE_NAMES[firstMove] || '—', attack);
}

function openingAndReply(family, segments) {
  const attack = segments.find(segment => /Attack|System|Gambit$/.test(segment) && !/Countergambit/.test(segment));
  const defense = segments.find(segment => IS_BLACK_DEFENSE.test(segment));
  const other = segments.find(segment => segment !== attack && segment !== defense);
  const reply = other ? `Linha: ${translateSegment(other)}` : 'Resposta principal';
  return { white: withAttack(translateFamily(family), attack), black: defense ? translateSegment(defense) : reply };
}

/** Só a parte do nome que muda em relação à abertura atual. */
export function describeTransition(name, currentName) {
  if (name === currentName) return 'mesma variante';
  const next = translateOpening(name);
  const nextSegments = next.variation.split(', ');
  if (splitName(name).family !== splitName(currentName).family) {
    return next.family + (next.variation ? ` · ${nextSegments[0]}` : '');
  }
  const currentSegments = translateOpening(currentName).variation.split(', ');
  const firstNew = nextSegments.findIndex((segment, index) => segment !== currentSegments[index]);
  return (firstNew < 0 ? '' : nextSegments.slice(firstNew).join(', ')) || next.variation || next.family;
}

const EXACT_VARIATION_BONUS = 100;
const SEGMENT_BONUS = 50;

/** O plano mais específico que casa com o nome da abertura, ou null. */
export function findOpeningPlan(name) {
  let best = null;
  let bestScore = -1;
  Object.entries(OPENING_PLANS).forEach(([key, plan]) => {
    const score = matchPlan(key, name);
    if (score <= bestScore) return;
    best = plan;
    bestScore = score;
  });
  return best;
}

function matchPlan(key, name) {
  if (key.includes(':')) return name.startsWith(key) ? key.length + EXACT_VARIATION_BONUS : -1;
  const { family, segments } = splitName(name);
  if (segments.some(segment => segment === key)) return key.length + SEGMENT_BONUS;
  return family.startsWith(key) ? key.length : -1;
}
