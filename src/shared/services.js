/**
 * Ponto de encontro entre as áreas do site. Cada área publica o que oferece às outras e
 * depende só deste contrato, nunca dos arquivos internos da área vizinha.
 *
 * ServiceName.PLAY        { openBotDialog, currentGame, analysisEngines, describeOpening }
 * ServiceName.OPENINGS    { openCourse, learnLine }
 * ServiceName.MIDDLEGAME  { findExercise, openExercise }
 * ServiceName.GAMES       { reportBoardGame }
 */
export const ServiceName = Object.freeze({ PLAY: 'play', OPENINGS: 'openings', MIDDLEGAME: 'middlegame', GAMES: 'games' });

const services = new Map();

export const provideService = (name, service) => services.set(name, service);

/** Devolve null enquanto a área não terminou de carregar. */
export const findService = name => services.get(name) ?? null;
