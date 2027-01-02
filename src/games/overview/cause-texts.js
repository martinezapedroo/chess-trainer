import { capitalize, joinWithAnd } from '../../shared/text.js';
import { Cause } from '../statistics/loss-causes.js';

/** Nome de cada causa, o que ela quer dizer e o que estudar por causa dela. */
export const CAUSE_TEXTS = {
  [Cause.CLOCK]: {
    title: 'O tempo acabou',
    meaning: 'A posição ainda dava jogo, ou já estava ganha, quando o relógio zerou.',
    study: 'Jogue com acréscimo, como 10+5 ou 15+10. Gaste tempo só quando houver captura, xeque ou ameaça, e decida rápido os outros lances.',
  },
  [Cause.RESIGNED_EARLY]: {
    title: 'Desistir cedo demais',
    meaning: 'A posição estava parelha quando você desistiu.',
    study: 'No seu nível, o adversário também erra. Só desista quando não houver mais nada a defender.',
  },
  [Cause.MISSED_WIN]: {
    title: 'Estar ganhando e não vencer',
    meaning: 'Você chegou a ter 3 peões ou mais de vantagem e deixou o adversário voltar.',
    study: 'Com vantagem, o jogo é de segurança: antes de cada lance, veja os xeques e as capturas dele, e troque peças sempre que puder. Com o rei dele sozinho, confira se ele ainda tem lance, para não empatar por afogamento.',
  },
  [Cause.THREAT]: {
    title: 'Não ver a ameaça do adversário',
    meaning: 'A partida estava parelha até uma peça ficar sem defesa ou um golpe dele passar.',
    study: 'Antes de soltar a peça, pergunte: que xeque, captura ou ataque ele tem depois deste lance?',
  },
  [Cause.CHANCE]: {
    title: 'Deixar passar a sua chance',
    meaning: 'Havia um ganho de material ou um mate, você jogou outra coisa e a partida virou.',
    study: 'Na sua vez, comece pelos seus xeques e capturas. Exercícios diários de tática treinam esse olhar.',
  },
  [Cause.OPENING]: {
    title: 'Sair mal da abertura',
    meaning: 'Você já estava pior no lance 10 e não conseguiu voltar.',
    study: 'Estude as primeiras jogadas destas aberturas e o plano que vem depois delas.',
  },
  [Cause.ENDGAME]: {
    title: 'Errar no final',
    meaning: 'Com poucas peças, um lance mudou o resultado.',
    study: 'Treine o básico dos finais: rei ativo, peão passado e oposição.',
  },
  [Cause.POSITION]: {
    title: 'Piorar aos poucos',
    meaning: 'Nenhum golpe simples: a posição foi ficando difícil no meio-jogo.',
    study: 'Treine os planos na aba Meio-jogo: melhorar a pior peça e escolher quando trocar ou avançar peões.',
  },
};

const MAX_TRAITS_IN_SENTENCE = 2;

const TRAITS = [
  ['wasWinning', count => `em <b>${count}</b> você esteve ganhando`],
  ['unseenThreat', count => `em <b>${count}</b> o lance que virou o jogo deixou peça solta, golpe ou mate para o adversário`],
  ['stalemates', count => `em <b>${count}</b> a partida empatou por afogamento, com a vitória na mão`],
  ['lowOnTime', count => `em <b>${count}</b> esse lance saiu com menos de 10% do tempo no relógio`],
  ['inEndgame', count => `em <b>${count}</b> a virada veio no final, com poucas peças`],
  ['decidedInOpening', count => `em <b>${count}</b> o problema apareceu até o lance 10`],
];

/** O que o próprio nome da causa já diz. */
const IMPLIED_TRAITS = {
  [Cause.MISSED_WIN]: ['wasWinning'], [Cause.THREAT]: ['unseenThreat'], [Cause.OPENING]: ['decidedInOpening'], [Cause.ENDGAME]: ['inEndgame'],
};

/** Só o que se repete: um caso isolado não é padrão. */
export const repeatedTraits = (traits, cause = null) => TRAITS
  .filter(([name]) => traits[name] > 1 && !IMPLIED_TRAITS[cause]?.includes(name))
  .map(([name, describe]) => describe(traits[name]));

/** Os traços mais importantes, em uma frase curta. */
export function traitsSentence(cause, traits) {
  const texts = repeatedTraits(traits, cause).slice(0, MAX_TRAITS_IN_SENTENCE);
  return texts.length ? ` ${capitalize(joinWithAnd(texts))}.` : '';
}
