import { PIECE_NAMES, PIECE_VALUES, opponentOf } from '../../shared/pieces.js';
import { FILES, isLightSquare, pawnDirection, relativeRank, squareCoordinates, squareName } from '../../shared/squares.js';
import { joinWithAnd } from '../../shared/text.js';
import { FileKind, fileKind, findKing, hasQueens, isEndgame, isPassedPawn, materialOf, pawnsOf, piecesOn, withTurn } from './position-facts.js';

/**
 * Cada regra olha a posição e devolve um conselho ou null:
 * { priority, title, text, tag, opponentTitle, opponentText }. Prioridade menor aparece antes.
 * Os textos opponent* descrevem o mesmo plano quando é o oponente quem o tem.
 * Para ensinar uma ideia nova, acrescente uma regra à lista certa, no fim do arquivo.
 */

const D_FILE = 3;
const E_FILE = 4;
const BOARD_SIDE = Object.freeze({ QUEEN: 'queen', CENTER: 'center', KING: 'king' });

const OPPONENT_PLAN_TAGS = ['ataque', 'plano', 'estrutura', 'peças'];
export const isOpponentPlan = advice => OPPONENT_PLAN_TAGS.includes(advice.tag);

export function positionalPlan(game, color, { isForOpponent = false } = {}) {
  const position = describePosition(game, color, isForOpponent);
  const rules = [materialBalance, ...(position.endgame ? [] : MIDDLEGAME_RULES), ...GENERAL_RULES];
  return rules
    .map(rule => rule(position))
    .filter(Boolean)
    .map(({ priority, title, text, tag, opponentTitle = title, opponentText = text }) => ({
      priority, tag,
      title: isForOpponent ? opponentTitle : title,
      text: isForOpponent ? opponentText : text,
    }))
    .sort((a, b) => a.priority - b.priority);
}

function describePosition(game, color, isForOpponent) {
  const opponent = opponentOf(color);
  const pieces = piecesOn(game);
  return {
    game, color, opponent, isForOpponent,
    moveNumber: game.moveNumber(),
    endgame: isEndgame(game),
    pieces: pieces.filter(piece => piece.color === color),
    opponentPieces: pieces.filter(piece => piece.color === opponent),
    pawns: pawnsOf(game, color),
    opponentPawns: pawnsOf(game, opponent),
    king: findKing(game, color),
    opponentKing: findKing(game, opponent),
  };
}

// ---------- utilidades das regras ----------

const ofType = (pieces, type) => pieces.filter(piece => piece.type === type);
const pawnOnFile = (pawns, fileIndex) => pawns.find(pawn => pawn.fileIndex === fileIndex);
const rankOf = square => Number(square[1]);
const homeRank = color => (color === 'w' ? 1 : 8);
const squareInFrontOf = (pawn, color) => squareName(pawn.fileIndex, pawn.rank + pawnDirection(color));

function sideOfKing(square) {
  const [fileIndex] = squareCoordinates(square);
  if (fileIndex >= 5) return BOARD_SIDE.KING;
  return fileIndex <= 2 ? BOARD_SIDE.QUEEN : BOARD_SIDE.CENTER;
}

const isCastledShort = (king, color) =>
  Boolean(king) && sideOfKing(king) === BOARD_SIDE.KING && relativeRank(rankOf(king), color) <= 2;

const kingShield = (pawns, color) =>
  pawns.filter(pawn => pawn.fileIndex >= 5 && relativeRank(pawn.rank, color) <= 3);

function undevelopedPieces({ game, color }) {
  return Object.entries({ b: 'n', g: 'n', c: 'b', f: 'b' })
    .map(([file, type]) => ({ type, square: file + homeRank(color) }))
    .filter(({ type, square }) => {
      const piece = game.get(square);
      return piece && piece.type === type && piece.color === color;
    });
}

const isolatedPawns = pawns =>
  pawns.filter(pawn => !pawns.some(other => Math.abs(other.fileIndex - pawn.fileIndex) === 1));

const mostAdvanced = (pawns, color) =>
  [...pawns].sort((a, b) => relativeRank(b.rank, color) - relativeRank(a.rank, color))[0];

const passedPawns = (game, pawns, color) => pawns.filter(pawn => isPassedPawn(game, pawn.square, color));

// ---------- material ----------

function materialBalance({ game, color, opponent }) {
  const difference = materialOf(game, color) - materialOf(game, opponent);
  if (difference >= 2) {
    return { priority: 5, tag: 'estratégia', title: 'Você tem vantagem material', text: 'Troque peças (não peões): quanto menos material, mais a vantagem pesa. Evite complicações e proteja tudo.' };
  }
  if (difference <= -2) {
    return { priority: 5, tag: 'estratégia', title: 'Você está com material a menos', text: 'Evite trocas, mantenha as peças no tabuleiro e busque complicações: ataque o rei, crie ameaças.' };
  }
  return null;
}

// ---------- abertura e meio-jogo ----------

function finishDevelopment(position) {
  const undeveloped = undevelopedPieces(position);
  if (!undeveloped.length || position.moveNumber < 4) return null;
  const names = undeveloped.map(({ type, square }) => `${PIECE_NAMES[type].toLowerCase()} de ${square}`).join(', ');
  return {
    priority: position.moveNumber > 10 ? 1.5 : 2, tag: 'abertura', title: 'Termine o desenvolvimento',
    text: `Ainda em casa: ${names}. Cada peça parada é uma peça a menos no meio-jogo.`,
  };
}

function castle({ game, color, king, moveNumber }) {
  if (king !== `e${homeRank(color)}`) return null;
  const rights = game.getCastlingRights(color);
  if (rights.k || rights.q) {
    return moveNumber < 6 ? null : {
      priority: moveNumber >= 10 ? 1.2 : 2.2, tag: 'segurança', title: 'Faça o roque',
      text: `Seu rei ainda está no centro. ${rights.k ? 'O roque pequeno' : 'O roque grande'} coloca o rei em segurança e ativa a torre.`,
    };
  }
  if (moveNumber < 8 || !hasQueens(game)) return null;
  return {
    priority: 1.5, tag: 'segurança', title: 'Rei preso no centro',
    text: 'Você perdeu o direito de rocar. Mantenha o centro fechado, troque damas se puder e "role" o rei manualmente para um canto protegido.',
  };
}

function connectRooks(position) {
  const { pieces, color, moveNumber } = position;
  const isHome = piece => rankOf(piece.square) === homeRank(color);
  const rooks = ofType(pieces, 'r');
  const piecesInTheWay = pieces.filter(piece => isHome(piece) && !'rk'.includes(piece.type));
  const applies = rooks.length === 2 && rooks.every(isHome) && piecesInTheWay.length
    && moveNumber >= 8 && !undevelopedPieces(position).length;
  return applies ? {
    priority: 3, tag: 'abertura', title: 'Conecte as torres',
    text: 'Tire as últimas peças (normalmente a dama) da primeira fileira para que as torres se protejam e possam ir para colunas centrais.',
  } : null;
}

function rookToOpenFile({ game, color, pieces, moveNumber }) {
  const filesOfKind = kind => [...FILES].filter((file, index) => fileKind(game, index, color) === kind);
  const openFiles = filesOfKind(FileKind.OPEN);
  const semiOpenFiles = filesOfKind(FileKind.SEMI_OPEN);
  const usefulFiles = [...openFiles, ...semiOpenFiles];
  const rooks = ofType(pieces, 'r');
  const isRookPlaced = rooks.some(rook => usefulFiles.includes(rook.square[0]));
  if (!rooks.length || isRookPlaced || !usefulFiles.length || moveNumber < 8) return null;
  const [file] = usefulFiles;
  return {
    priority: 3, tag: 'peças',
    title: `Torre para a coluna ${file}`,
    text: openFiles.length
      ? `Coluna(s) aberta(s): ${openFiles.join(', ')}. Torres pertencem a colunas abertas; quem domina a coluna entra na 7ª fileira adversária.`
      : `Coluna(s) semiaberta(s) para você: ${semiOpenFiles.join(', ')}. Uma torre ali pressiona o peão adversário da coluna.`,
    opponentTitle: `Ocupar a coluna ${file} com a torre`,
    opponentText: `Ele pode usar a coluna ${file} para entrar no seu campo. Dispute a coluna com a sua torre.`,
  };
}

function pawnChainDirection({ color, pawns, opponentPawns }) {
  const dPawn = pawnOnFile(pawns, D_FILE);
  const ePawn = pawnOnFile(pawns, E_FILE);
  if (!dPawn || !ePawn) return null;
  const isBlocked = pawn => opponentPawns.some(other =>
    other.fileIndex === pawn.fileIndex && other.rank === pawn.rank + pawnDirection(color));
  const isAhead = (pawn, other) => relativeRank(pawn.rank, color) > relativeRank(other.rank, color);
  if (isBlocked(ePawn) && isAhead(ePawn, dPawn)) return kingsideChain(dPawn, ePawn, color);
  if (isBlocked(dPawn) && isAhead(dPawn, ePawn)) return queensideChain(ePawn, dPawn, color);
  return null;
}

const kingsideChain = (base, head, color) => ({
  priority: 2.5, tag: 'plano',
  title: 'Ataque na ala do rei (para onde aponta sua cadeia)',
  text: `Sua cadeia ${base.square}-${head.square} aponta para a ala do rei. Plano típico: ruptura com o peão f (f${color === 'w' ? '4-f5' : '5-f4'}), peças para a ala do rei, ataque ao roque.`,
  opponentTitle: 'Atacar na ala do rei, seguindo a cadeia de peões',
  opponentText: `A cadeia ${base.square}-${head.square} dele aponta para a ala do rei: espere a ruptura com o peão f e peças indo para o seu roque. Contra-ataque no centro ou na ala da dama.`,
});

const queensideChain = (base, head, color) => ({
  priority: 2.5, tag: 'plano',
  title: 'Jogue na ala da dama (para onde aponta sua cadeia)',
  text: `Sua cadeia ${base.square}-${head.square} aponta para a ala da dama. Plano típico: ruptura com o peão c (c${color === 'w' ? '4-c5' : '5-c4'}), torres na coluna c, expansão com b e a.`,
  opponentTitle: 'Jogar na ala da dama, seguindo a cadeia de peões',
  opponentText: `A cadeia ${base.square}-${head.square} dele aponta para a ala da dama: espere a ruptura com o peão c e torres na coluna c.`,
});

function attackChainBase({ opponent, pawns, opponentPawns }) {
  const dPawn = pawnOnFile(opponentPawns, D_FILE);
  const ePawn = pawnOnFile(opponentPawns, E_FILE);
  const isChain = dPawn && ePawn && Math.abs(dPawn.rank - ePawn.rank) === 1;
  const isLocked = isChain && pawns.some(pawn =>
    pawn.fileIndex === E_FILE && pawn.rank === ePawn.rank + pawnDirection(opponent));
  if (!isLocked) return null;
  const base = relativeRank(dPawn.rank, opponent) < relativeRank(ePawn.rank, opponent) ? dPawn : ePawn;
  return {
    priority: 3, tag: 'plano',
    title: `Ataque a base da cadeia adversária (${base.square})`,
    text: `A base da cadeia é o ponto que segura tudo. Pressione ${base.square} com peões (ruptura lateral) e peças.`,
    opponentTitle: `Pressionar a base da sua cadeia (${base.square})`,
    opponentText: `Mantenha ${base.square} bem defendido: se cair, sua cadeia desmorona.`,
  };
}

function oppositeCastling({ king, opponentKing }) {
  if (!king || !opponentKing) return null;
  const sides = [sideOfKing(king), sideOfKing(opponentKing)];
  if (sides.includes(BOARD_SIDE.CENTER) || sides[0] === sides[1]) return null;
  const pawnsToPush = sides[1] === BOARD_SIDE.KING ? ['g', 'h'] : ['a', 'b', 'c'];
  return {
    priority: 2, tag: 'ataque',
    title: 'Roques opostos: corrida de ataques',
    text: `Avance os peões ${joinWithAnd(pawnsToPush)} contra o rei adversário: você pode, porque seu rei está do outro lado. Velocidade é tudo; não perca tempo defendendo.`,
    opponentTitle: 'Avançar os peões contra o seu rei',
    opponentText: `Com roques opostos, ele vai avançar os peões ${joinWithAnd(pawnsToPush)} contra você. Seja mais rápido no seu ataque.`,
  };
}

function weakenedOpponentCastle({ opponent, opponentKing, opponentPawns }) {
  if (!isCastledShort(opponentKing, opponent)) return null;
  const shield = kingShield(opponentPawns, opponent);
  const advanced = shield.filter(pawn => relativeRank(pawn.rank, opponent) === 3);
  if (shield.length >= 3 && !advanced.length) return null;
  const holes = advanced.map(pawn => pawn.square).join(', ');
  return {
    priority: 2.3, tag: 'ataque',
    title: 'O roque adversário está enfraquecido',
    text: `${holes ? `Peões avançados (${holes}) deixam casas fracas.` : 'Faltam peões na frente do rei.'} Traga a dama e outra peça (cavalo/bispo) para a ala do rei e procure sacrifícios.`,
    opponentTitle: 'Atacar o seu roque enfraquecido',
    opponentText: `${holes ? `Seus peões avançados (${holes}) deixaram casas fracas.` : 'Faltam peões na frente do seu rei.'} Espere a dama e as peças dele vindo para lá; mantenha defensores perto do rei.`,
  };
}

function exposedOwnCastle({ color, king, pawns }) {
  if (!isCastledShort(king, color) || kingShield(pawns, color).length >= 2) return null;
  return {
    priority: 2.4, tag: 'segurança', title: 'Seu roque está exposto',
    text: 'Mantenha peças defensoras perto do rei (cavalo em f3/f6, bispo em g2/g7) e evite mais lances de peão na frente dele.',
  };
}

function knightOutpost(position) {
  const knights = ofType(position.pieces, 'n');
  const square = knights.length ? bestOutpost(position) : null;
  if (!square || knights.some(knight => knight.square === square)) return null;
  return {
    priority: 3, tag: 'peças',
    title: `Casa forte em ${square}`,
    text: `${square} é apoiada por um peão seu e nenhum peão adversário pode expulsar uma peça de lá. É a casa ideal para um cavalo.`,
    opponentTitle: `Instalar um cavalo em ${square}`,
    opponentText: `${square} é uma casa forte para ele (você não consegue expulsá-lo com peões). Controle ou ocupe essa casa antes, ou esteja pronto para trocar o cavalo que chegar lá.`,
  };
}

/** Casa avançada apoiada por um peão próprio e que nenhum peão adversário pode atacar. */
function bestOutpost({ game, color, pawns, opponentPawns }) {
  const candidates = [];
  for (let fileIndex = 1; fileIndex <= 6; fileIndex++) {
    for (let rank = 1; rank <= 8; rank++) {
      const advance = relativeRank(rank, color);
      if (advance < 4 || advance > 6) continue;
      const square = squareName(fileIndex, rank);
      const occupant = game.get(square);
      const hasOwnPawn = occupant && occupant.color === color && occupant.type === 'p';
      const isBeside = pawn => Math.abs(pawn.fileIndex - fileIndex) === 1;
      const isSupported = pawns.some(pawn => isBeside(pawn) && pawn.rank === rank - pawnDirection(color));
      const canBeAttacked = opponentPawns.some(pawn => isBeside(pawn) && (color === 'w' ? pawn.rank > rank : pawn.rank < rank));
      if (hasOwnPawn || !isSupported || canBeAttacked) continue;
      candidates.push({ square, weight: advance + (fileIndex >= 2 && fileIndex <= 5 ? 1 : 0) });
    }
  }
  return candidates.sort((a, b) => b.weight - a.weight)[0]?.square ?? null;
}

function badBishop({ color, pieces, pawns }) {
  const isBlockedByOwnPawns = bishop => pawns.filter(pawn =>
    pawn.fileIndex >= 2 && pawn.fileIndex <= 5
    && isLightSquare(pawn.square) === isLightSquare(bishop.square)
    && relativeRank(pawn.rank, color) >= 3).length >= 3;
  const bishop = ofType(pieces, 'b').find(isBlockedByOwnPawns);
  return bishop ? {
    priority: 4, tag: 'peças', title: `Bispo ruim (${bishop.square})`,
    text: `Seu bispo de casas ${isLightSquare(bishop.square) ? 'claras' : 'escuras'} está preso atrás dos seus próprios peões. Troque-o por uma peça ativa adversária ou leve-o para fora da cadeia.`,
  } : null;
}

function bishopPair({ pieces, opponentPieces }) {
  if (ofType(pieces, 'b').length !== 2 || ofType(opponentPieces, 'b').length >= 2) return null;
  return {
    priority: 4, tag: 'estratégia', title: 'Você tem o par de bispos',
    text: 'Abra a posição (trocas de peões) para os bispos ganharem força. Evite trocar um deles sem motivo.',
  };
}

function openCenter({ pawns, opponentPawns, moveNumber }) {
  const hasCenterPawn = [...pawns, ...opponentPawns].some(({ fileIndex }) => fileIndex === D_FILE || fileIndex === E_FILE);
  if (hasCenterPawn || moveNumber < 6) return null;
  return {
    priority: 3.5, tag: 'estratégia', title: 'Centro aberto',
    text: 'Sem peões no centro, a atividade das peças decide: centralize, coloque torres nas colunas d/e e não deixe o rei no meio.',
  };
}

// ---------- qualquer fase ----------

function ownIsolatedQueenPawn({ pawns, endgame, isForOpponent }) {
  const pawn = pawnOnFile(isolatedPawns(pawns), D_FILE);
  if (!pawn || endgame || isForOpponent) return null;
  return {
    priority: 3, tag: 'estrutura', title: `Peão isolado em ${pawn.square}`,
    text: 'Com peão isolado no meio-jogo: jogue ativo, use as casas e4/e5 (ou c5) para os cavalos, ataque o rei e prepare a ruptura com esse peão. Evite trocar peças: no final ele é uma fraqueza.',
  };
}

function opponentIsolatedPawn({ opponent, opponentPawns, endgame }) {
  const isolated = isolatedPawns(opponentPawns);
  const queenPawn = pawnOnFile(isolated, D_FILE);
  const pawn = queenPawn || (endgame ? null : isolated[0]);
  if (!pawn) return null;
  const titles = {
    title: `Peão isolado adversário em ${pawn.square}`,
    opponentTitle: `Atacar seu peão isolado em ${pawn.square}`,
  };
  if (!queenPawn) {
    return {
      ...titles, priority: 4, tag: 'estrutura',
      text: 'Peões isolados não podem ser defendidos por outros peões: ataque-os com peças.',
      opponentText: 'Ele não pode ser defendido por peões: mantenha uma peça protegendo-o.',
    };
  }
  const blockade = squareInFrontOf(pawn, opponent);
  return {
    ...titles, priority: 3, tag: 'estrutura',
    text: `Bloqueie a casa ${blockade} (o ideal é um cavalo), troque peças e ataque o peão com torres. Quanto mais simplificado, mais fraco ele fica.`,
    opponentText: `Ele vai bloquear ${blockade} e trocar peças. Mantenha peças ativas e procure a ruptura com esse peão antes do final.`,
  };
}

function opponentDoubledPawns({ opponentPawns }) {
  const file = [...FILES].find((_, index) => opponentPawns.filter(pawn => pawn.fileIndex === index).length > 1);
  return file ? {
    priority: 4.5, tag: 'estrutura',
    title: `Peões dobrados adversários (coluna ${file})`,
    text: 'Peões dobrados são lentos e difíceis de defender. Pressione-os, principalmente em finais.',
    opponentTitle: `Pressionar seus peões dobrados (coluna ${file})`,
    opponentText: 'Peões dobrados ficam fracos no final: evite trocas que levem a um final ruim para você.',
  } : null;
}

function ownPassedPawn({ game, color, pawns, endgame }) {
  const pawn = mostAdvanced(passedPawns(game, pawns, color), color);
  return pawn ? {
    priority: endgame ? 1.5 : 3.5, tag: 'estrutura',
    title: `Peão passado em ${pawn.square}`,
    text: endgame
      ? 'Empurre-o com o apoio do rei. Torres ficam ATRÁS do peão passado (o seu ou o do adversário).'
      : 'Peões passados devem ser empurrados ("peão passado quer andar"). Apoie com peças e torre atrás dele.',
    opponentTitle: `Empurrar o peão passado em ${pawn.square}`,
    opponentText: `Ele quer avançar o peão passado de ${pawn.square}. Bloqueie a casa da frente com uma peça.`,
  } : null;
}

function opponentPassedPawn({ game, opponent, opponentPawns, isForOpponent }) {
  const pawn = mostAdvanced(passedPawns(game, opponentPawns, opponent), opponent);
  if (!pawn || isForOpponent) return null;
  return {
    priority: relativeRank(pawn.rank, opponent) >= 5 ? 1.3 : 3, tag: 'defesa',
    title: `Bloqueie o peão passado em ${pawn.square}`,
    text: `Coloque uma peça em ${squareInFrontOf(pawn, opponent)} (de preferência um cavalo) para parar o peão, ou ataque-o antes que avance.`,
  };
}

function pawnMajority({ pawns, opponentPawns, opponentKing, endgame }) {
  const hasMajority = isOnWing => pawns.filter(isOnWing).length > opponentPawns.filter(isOnWing).length;
  const isOpponentKingside = opponentKing && sideOfKing(opponentKing) === BOARD_SIDE.KING;
  if (hasMajority(pawn => pawn.fileIndex <= 2) && (endgame || isOpponentKingside)) {
    return {
      priority: endgame ? 2 : 4.5, tag: 'estrutura',
      title: 'Maioria de peões na ala da dama',
      text: 'Avance esses peões (o candidato primeiro) para criar um peão passado. Nos finais, um passado distante é decisivo.',
      opponentTitle: 'Usar a maioria dele na ala da dama',
      opponentText: 'Ele pode criar um peão passado na ala da dama: cuidado ao simplificar para um final.',
    };
  }
  return endgame && hasMajority(pawn => pawn.fileIndex >= 5) ? {
    priority: 2, tag: 'estrutura', title: 'Maioria de peões na ala do rei',
    text: 'Avance a maioria para criar um peão passado, com o rei apoiando.',
  } : null;
}

function activateKing({ endgame }) {
  return endgame ? {
    priority: 1.4, tag: 'final', title: 'Final: ative o rei',
    text: 'No final o rei é uma peça de ataque: leve-o para o centro e para perto dos peões.',
  } : null;
}

const MAX_MOBILITY_OF_BAD_PIECE = 2;

function improveWorstPiece(position) {
  if (position.moveNumber < 8 || position.isForOpponent) return null;
  const worst = leastActivePiece(position);
  if (!worst || worst.mobility > MAX_MOBILITY_OF_BAD_PIECE) return null;
  return {
    priority: 3.2, tag: 'peças',
    title: `Melhore sua pior peça: ${PIECE_NAMES[worst.type].toLowerCase()} em ${worst.square}`,
    text: `Ela tem só ${worst.mobility} lance${worst.mobility === 1 ? ' possível' : 's possíveis'}. Quando não souber o que fazer, encontre uma casa melhor para a peça menos ativa.`,
  };
}

function leastActivePiece({ game, color, pieces, moveNumber }) {
  const position = withTurn(game, color);
  if (!position) return null;
  return pieces
    .filter(piece => !'pk'.includes(piece.type) && hasHadTimeToDevelop(piece, color, moveNumber))
    .map(({ type, square }) => ({ type, square, mobility: position.moves({ square }).length }))
    .sort((a, b) => a.mobility - b.mobility || PIECE_VALUES[b.type] - PIECE_VALUES[a.type])[0];
}

function hasHadTimeToDevelop({ type, square }, color, moveNumber) {
  if (type === 'r') return moveNumber >= 18;
  const isMinorPieceAtHome = 'nb'.includes(type) && rankOf(square) === homeRank(color);
  return !isMinorPieceAtHome || moveNumber >= 15;
}

const MIDDLEGAME_RULES = [
  finishDevelopment, castle, connectRooks, rookToOpenFile, pawnChainDirection, attackChainBase, oppositeCastling,
  weakenedOpponentCastle, exposedOwnCastle, knightOutpost, badBishop, bishopPair, openCenter,
];

const GENERAL_RULES = [
  ownIsolatedQueenPawn, opponentIsolatedPawn, opponentDoubledPawns, ownPassedPawn, opponentPassedPawn,
  pawnMajority, activateKing, improveWorstPiece,
];
