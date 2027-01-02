import { startAccount } from './account/index.js';
import { startAppearance } from './appearance/index.js';
import { startGames } from './games/index.js';
import { startPlay } from './play/index.js';
import { byId } from './shared/dom.js';
import { enableNavigation } from './shell/navigation.js';
import { startMiddlegameTraining } from './training/middlegame/index.js';
import { startOpeningTraining } from './training/openings/index.js';
import { startTacticsTraining } from './training/tactics/index.js';

const BOARD_IDS = ['board', 'tboard', 'pboard', 'mboard', 'gboard'];

enableNavigation();
startOpeningTraining();
startTacticsTraining();
startMiddlegameTraining();
startGames();
startAccount();
startAppearance(BOARD_IDS.map(byId));
startPlay();
