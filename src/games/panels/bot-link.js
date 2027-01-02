import { ServiceName, findService } from '../../shared/services.js';
import { Mode, setMode } from '../../shell/navigation.js';
import { opponentName } from '../game-text.js';

/** Abre a aba Jogar para continuar contra o bot a partir de uma posição da partida. */
export function continueAgainstBot(game, sans) {
  setMode(Mode.PLAY);
  findService(ServiceName.PLAY).openBotDialog({ sans, color: game.color, name: `sua partida contra ${opponentName(game)}` });
}
