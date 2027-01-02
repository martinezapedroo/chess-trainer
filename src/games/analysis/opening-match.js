import { Chess } from '../../chess/chess.js';
import { positionKey } from '../../shared/position.js';

const MIN_COMMON_PLIES = 4;
const MAX_SUGGESTIONS = 2;
const positionMaps = new WeakMap();

/** Map(posição → Map(lance → linha do curso)). */
function coursePositions(course) {
  if (!positionMaps.has(course)) positionMaps.set(course, mapCoursePositions(course));
  return positionMaps.get(course);
}

function mapCoursePositions({ lines }) {
  const positions = new Map();
  for (const { id, moves } of lines) {
    const game = new Chess();
    for (const san of moves.split(' ')) {
      const key = positionKey(game.fen());
      if (!positions.has(key)) positions.set(key, new Map());
      if (!positions.get(key).has(san)) positions.get(key).set(san, id);
      game.move(san);
    }
  }
  return positions;
}

/**
 * Até onde a partida seguiu os cursos do site. Devolve o curso mais parecido no formato gravado, ou null:
 * { c: curso, common: meios-lances em comum, line: linha seguida,
 *   left: { ply, mine: saí eu?, want: lances do curso, line } ou null }
 */
export function matchOpening(sans, color, courses) {
  return courses
    .filter(course => course.color === color)
    .map(course => matchCourse(sans, color, course))
    .filter(match => match.common >= MIN_COMMON_PLIES)
    .reduce((best, match) => (best && best.common >= match.common ? best : match), null);
}

function matchCourse(sans, color, course) {
  const positions = coursePositions(course);
  const game = new Chess();
  let match = { c: course.id, common: 0, left: null, line: null };
  sans.forEach((san, index) => {
    const courseMoves = positions.get(positionKey(game.fen()));
    if (courseMoves?.has(san)) {
      match = { ...match, common: index + 1, left: null, line: courseMoves.get(san) };
    } else if (courseMoves) {
      match = { ...match, left: describeDeparture(courseMoves, index + 1, game.turn() === color) };
    }
    game.move(san);
  });
  return match;
}

const describeDeparture = (courseMoves, ply, mine) => ({
  ply, mine, want: [...courseMoves.keys()].slice(0, MAX_SUGGESTIONS), line: [...courseMoves.values()][0],
});
