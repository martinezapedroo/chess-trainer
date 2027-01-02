import { OPENING_COURSES } from '../../data/courses.js';
import { fetchJson } from '../../shared/fetch-json.js';
import { gameFromSans } from '../../shared/position.js';

/**
 * Exercícios gerados por tools/montar-meio-jogo.py a partir de tools/meio-jogo.txt, com todos os lances já avaliados.
 * Campos: c = curso, l = linha, th = tema, g = lances até a posição, t = título, end = conclusão,
 * plans = [{ t, w, ok }], seq = [{ o, m, w, err, ev }]: lance do adversário, lance do plano, porquê, imprecisão e avaliações.
 */
const EXERCISES_URL = 'middlegame.json?v=1';

export const TOPICS = {
  rei: { name: 'Ataque ao rei', description: 'Juntar peças e abrir linhas contra o roque.' },
  centro: { name: 'Centro e espaço', description: 'Usar os peões centrais para ganhar tempo e casas.' },
  pecas: { name: 'Peças ativas', description: 'Levar cada peça para a casa onde ela mais incomoda.' },
  coluna: { name: 'Colunas abertas', description: 'Abrir uma coluna e entrar por ela com a torre.' },
  fracos: { name: 'Peões fracos', description: 'Criar alvos que o adversário tem de defender.' },
  isolado: { name: 'Peão isolado', description: 'Bloquear o do adversário ou avançar o seu na hora certa.' },
  bispos: { name: 'Par de bispos', description: 'Ficar com os dois bispos e abrir o jogo para eles.' },
  flanco: { name: 'Avanço na ala da dama', description: 'Ganhar espaço com os peões do lado da dama.' },
  trocas: { name: 'Trocas certas', description: 'Trocar a peça que segura o plano do adversário.' },
};

let download = null;

export function loadExercises() {
  if (!download) {
    download = fetchJson(EXERCISES_URL);
    download.catch(() => { download = null; }); // uma falha não pode impedir a próxima tentativa
  }
  return download;
}

export const courseOf = exercise => courseById(exercise.c);
export const courseById = id => OPENING_COURSES.find(course => course.id === id);
export const lineNameOf = exercise => courseOf(exercise).lines.find(line => line.id === exercise.l).name;
export const openingMovesOf = exercise => exercise.g.split(' ');
export const startingFen = exercise => gameFromSans(openingMovesOf(exercise)).fen();

/** Filtro das listas: por abertura, por tema ou, sem filtro, todos misturados. */
export const courseFilter = courseId => ({
  isCourse: true, name: courseById(courseId).name, matches: exercise => exercise.c === courseId,
});
export const topicFilter = topicId => ({
  isCourse: false, name: TOPICS[topicId].name, description: TOPICS[topicId].description, matches: exercise => exercise.th === topicId,
});
