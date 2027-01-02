import { ProgressStore } from '../../shared/progress-store.js';
import { StorageKey } from '../../shared/storage.js';

const PUZZLES_BEFORE_RETRY = 5;
const MIN_WRONG_DECISIONS = 4;

/**
 * Formato gravado, por tema:
 * done[exercício] = { ok: acertou de primeira na última vez, at: nº do exercício em que apareceu }
 * cat[decisão certa] = { n, ok }; wrong[decisão escolhida por engano] = vezes; count = exercícios feitos
 */
export class TacticsProgress {
  #store;

  constructor({ onReload }) {
    this.#store = new ProgressStore(StorageKey.TACTICS, { onReload });
  }

  #of(theme) {
    return { done: {}, count: 0, cat: {}, wrong: {}, ...this.#store.data[theme.id] };
  }

  hasStarted(theme) {
    return this.#of(theme).count > 0;
  }

  countSolved(theme, puzzles) {
    const { done } = this.#of(theme);
    return puzzles.filter(({ id }) => done[id]?.ok).length;
  }

  resultsByDecision(theme, decision) {
    const { n: total, ok: correct } = this.#of(theme).cat[decision] || { n: 0, ok: 0 };
    return { total, correct };
  }

  /** A decisão que mais aparece nos erros, se houver erros suficientes para falar em tendência. */
  commonMistake(theme) {
    const mistakes = Object.entries(this.#of(theme).wrong).sort((a, b) => b[1] - a[1]);
    const total = mistakes.reduce((sum, [, times]) => sum + times, 0);
    if (total < MIN_WRONG_DECISIONS) return null;
    const [decision, times] = mistakes[0];
    return times / total >= 0.5 ? { decision, times, total } : null;
  }

  record(theme, puzzle, { isCorrect, chosenDecision }) {
    const { done, count, cat, wrong } = this.#of(theme);
    const rightDecision = puzzle.cat;
    const results = cat[rightDecision] || { n: 0, ok: 0 };
    const isWrongDecision = chosenDecision && chosenDecision !== rightDecision;
    this.#store.data[theme.id] = {
      done: { ...done, [puzzle.id]: { ok: isCorrect, at: count + 1 } },
      count: count + 1,
      cat: { ...cat, [rightDecision]: { n: results.n + 1, ok: results.ok + (isCorrect ? 1 : 0) } },
      wrong: isWrongDecision ? { ...wrong, [chosenDecision]: (wrong[chosenDecision] || 0) + 1 } : wrong,
    };
    this.#store.save();
  }

  reset(theme) {
    delete this.#store.data[theme.id];
    this.#store.save();
  }

  /** Primeiro os errados que já descansaram; depois os novos, do mais fácil ao mais difícil; por fim, os mais antigos. */
  pickNext(theme, puzzles, current) {
    const { done, count } = this.#of(theme);
    const others = puzzles.filter(puzzle => puzzle !== current);
    const byAge = (a, b) => done[a.id].at - done[b.id].at;
    const due = others.filter(({ id }) => done[id] && !done[id].ok && count - done[id].at >= PUZZLES_BEFORE_RETRY);
    if (due.length) return due.sort(byAge)[0];
    const fresh = others.filter(({ id }) => !done[id]);
    if (fresh.length) return pickFresh(fresh);
    return others.sort(byAge)[0] || current;
  }
}

const randomItem = items => items[Math.floor(Math.random() * items.length)];

/** Sorteia também a decisão, para a resposta certa não seguir um padrão. */
function pickFresh(puzzles) {
  const easiest = Math.min(...puzzles.map(puzzle => puzzle.lvl));
  const candidates = puzzles.filter(puzzle => puzzle.lvl === easiest);
  const decision = randomItem([...new Set(candidates.map(puzzle => puzzle.cat))]);
  return randomItem(candidates.filter(puzzle => puzzle.cat === decision));
}
