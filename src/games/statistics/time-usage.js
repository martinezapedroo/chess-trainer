import { average } from '../../shared/collections.js';
import { Ending, importantMistakes } from '../categories.js';
import { hasResult, isLoss, isWin, parseTimeControl } from './results.js';

const QUICK_MOVE_SECONDS = 3;
const LOW_CLOCK_SHARE = 0.1;
const COMPARED_MOVE = 20;
const STAGES = [{ name: 'Lances 2 a 10', until: 10 }, { name: 'Lances 11 a 25', until: 25 }, { name: 'Lance 26 em diante', until: Infinity }];

/** Como o jogador usa o relógio e quanto isso custa. */
export function timeUsage(games) {
  const finished = games.filter(hasResult);
  const losses = finished.filter(isLoss);
  const endedOnTime = game => game.end === Ending.TIME;
  const withClock = games.filter(game => game.clk && parseTimeControl(game.tc)).map(readClock);
  return {
    gamesWithClock: withClock.length,
    losses: losses.length,
    lossesOnTime: losses.filter(endedOnTime).length,
    winsOnTime: finished.filter(game => isWin(game) && endedOnTime(game)).length,
    secondsByStage: averageByStage(withClock.flatMap(({ moves }) => moves)),
    remaining: compareRemainingTime(withClock),
    mistakes: countMistakes(withClock),
  };
}

/** moves: [{ ply, number, seconds }] do jogador, com o tempo gasto em cada lance. */
function readClock(game) {
  const { base, increment } = parseTimeControl(game.tc);
  const firstIndex = game.color === 'w' ? 0 : 1;
  const moves = [];
  for (let index = firstIndex; index < game.sans.length; index += 2) {
    const clockBefore = index >= 2 ? game.clk[index - 2] : base;
    moves.push({
      ply: index + 1,
      number: Math.floor(index / 2) + 1,
      seconds: Math.max(0, clockBefore - game.clk[index] + increment),
    });
  }
  return { game, base, firstIndex, moves };
}

function averageByStage(moves) {
  const afterFirst = moves.filter(({ number }) => number > 1);
  const stageOf = number => STAGES.findIndex(({ until }) => number <= until);
  return STAGES.map(({ name }, index) => ({
    name, seconds: average(afterFirst.filter(({ number }) => stageOf(number) === index).map(({ seconds }) => seconds)),
  }));
}

/** Parte do tempo que sobra, para mim e para o adversário, depois do lance 20. */
function compareRemainingTime(clocks) {
  const long = clocks.filter(({ game }) => game.sans.length >= COMPARED_MOVE * 2);
  const lastPair = COMPARED_MOVE * 2 - 2;
  return {
    games: long.length,
    mine: average(long.map(({ game, base, firstIndex }) => game.clk[lastPair + firstIndex] / base)),
    opponent: average(long.map(({ game, base, firstIndex }) => game.clk[lastPair + 1 - firstIndex] / base)),
  };
}

function countMistakes(clocks) {
  const mistakes = clocks.filter(({ game }) => game.r).flatMap(({ game, base, moves }) =>
    importantMistakes(game).map(({ ply }) => ({
      isQuick: moves.find(move => move.ply === ply).seconds <= QUICK_MOVE_SECONDS,
      isLowOnTime: game.clk[ply - 1] < base * LOW_CLOCK_SHARE,
    })));
  return {
    total: mistakes.length,
    quick: mistakes.filter(({ isQuick }) => isQuick).length,
    lowOnTime: mistakes.filter(({ isLowOnTime }) => isLowOnTime).length,
  };
}
