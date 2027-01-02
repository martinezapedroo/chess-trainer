import { FactCategory, MistakeCategory } from './categories.js';
import { unique } from '../shared/collections.js';

/**
 * O que cada tipo de erro pede de treino.
 * categories: erros que viram exercícios; fact: fatos da partida, que viram prática.
 * O id fica gravado quando o usuário marca um assunto como treinado.
 */
export const TOPICS = [
  {
    id: 'resposta', categories: [MistakeCategory.HANGING_PIECE, MistakeCategory.TACTIC_ALLOWED],
    title: 'Não ver a ameaça do adversário',
    description: 'Uma peça ficou sem defesa, ou o lance permitiu um golpe dele.',
    advice: 'Antes de soltar a peça, procure os xeques, as capturas e os ataques que ele passa a ter.',
  },
  {
    id: 'golpe', categories: [MistakeCategory.TACTIC_MISSED, MistakeCategory.FREE_CAPTURE],
    title: 'Deixar passar um ganho de material',
    description: 'Dava para ganhar uma peça ou um peão, e você jogou outra coisa.',
    advice: 'Na sua vez, comece pelos xeques, pelas capturas e pelas peças dele sem defesa.',
  },
  {
    id: 'mate', categories: [MistakeCategory.MATE],
    title: 'Mate perdido ou permitido',
    description: 'Você tinha mate e não viu, ou deixou o adversário dar mate.',
    advice: 'Com damas e torres no tabuleiro, confira os xeques dos dois lados e deixe uma casa de fuga para o seu rei.',
  },
  {
    id: 'vantagem', fact: FactCategory.MISSED_WIN,
    weight: 0.5, // a vantagem perdida já aparece em parte nos próprios erros e no relógio
    title: 'Não vencer com a posição ganha',
    description: 'Você tinha 3 peões ou mais de vantagem, e a partida não virou vitória.',
    advice: 'Com vantagem, troque peças, evite complicar e responda primeiro às ameaças.',
  },
  {
    id: 'tempo', fact: FactCategory.LOST_ON_TIME,
    title: 'Perder no relógio',
    description: 'Seu tempo acabou antes do fim da partida.',
    advice: 'Gaste tempo nos lances com capturas e xeques e jogue rápido os simples. Partidas com acréscimo, como 10+5, ajudam a criar esse ritmo.',
  },
  {
    id: 'abertura', categories: [MistakeCategory.OPENING],
    title: 'Erro na abertura',
    description: 'Um lance ruim até o lance 10.',
    advice: 'Erros que apareceram antes do lance 11.',
  },
  {
    id: 'final', categories: [MistakeCategory.ENDGAME],
    title: 'Erro no final',
    description: 'Um lance ruim com poucas peças no tabuleiro.',
    advice: 'Erros com poucas peças no tabuleiro.',
  },
  {
    id: 'rei', fact: FactCategory.LATE_CASTLING,
    title: 'Demorar para rocar',
    description: 'No lance 14, seu rei ainda estava sem roque.',
    advice: 'Roque antes do lance 10, de preferência. Com as damas no tabuleiro, o rei no centro vira alvo.',
  },
];

export const MISTAKE_TOPICS = TOPICS.filter(topic => topic.categories);

/**
 * Junta os erros e fatos de uma ou mais partidas por assunto, do que mais custou para o que menos custou;
 * os já treinados ficam no fim.
 * training: { isTrained(game, mistake), isTopicPractised(topicId, gameId) }
 */
export function diagnose(games, training) {
  return TOPICS
    .map(topic => diagnoseTopic(topic, games, training))
    .filter(({ mistakes, facts }) => mistakes.length || facts.length)
    .sort((a, b) => a.isDone - b.isDone || b.cost - a.cost);
}

function diagnoseTopic(topic, games, training) {
  const { categories = [], fact: factCategory, weight = 1 } = topic;
  const mistakes = games
    .flatMap(game => game.r.errs.filter(({ cat }) => categories.includes(cat)).map(mistake => ({ game, mistake })))
    .sort(byLoss);
  const facts = games
    .flatMap(game => game.r.facts.filter(({ cat }) => cat === factCategory).map(fact => ({ game, fact, cost: fact.cost * weight })))
    .sort((a, b) => b.cost - a.cost);
  const gameIds = unique([...mistakes, ...facts].map(({ game }) => game.id));
  const trainedCount = mistakes.filter(({ game, mistake }) => training.isTrained(game, mistake)).length;
  return {
    topic, mistakes, facts, gameIds, trainedCount,
    cost: mistakes.reduce((sum, { mistake }) => sum + mistake.loss / 100, 0) + facts.reduce((sum, { cost }) => sum + cost, 0),
    isDone: mistakes.length ? trainedCount === mistakes.length : gameIds.every(id => training.isTopicPractised(topic.id, id)),
  };
}

/** entries: [{ game, mistake }], do erro mais caro para o mais barato. */
export const byLoss = (a, b) => b.mistake.loss - a.mistake.loss;
