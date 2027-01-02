import { ProgressStore } from '../../shared/progress-store.js';
import { StorageKey } from '../../shared/storage.js';

const EXERCISES_BEFORE_RETRY = 4;

/** Formato gravado: done[exercício] = { ok: sem erro na última vez, at: nº do exercício em que apareceu }; count = exercícios feitos. */
export class MiddlegameProgress {
  #store;

  constructor({ onReload }) {
    this.#store = new ProgressStore(StorageKey.MIDDLEGAME, {
      onReload,
      normalize: data => ({ ...data, done: data.done || {}, count: data.count || 0 }),
    });
  }

  get hasStarted() {
    return this.#store.data.count > 0;
  }

  isDone(exercise) {
    return Boolean(this.#resultOf(exercise));
  }

  isPerfect(exercise) {
    return Boolean(this.#resultOf(exercise)?.ok);
  }

  countPerfect(exercises) {
    return exercises.filter(exercise => this.isPerfect(exercise)).length;
  }

  record(exercise, isPerfect) {
    const { data } = this.#store;
    data.count++;
    data.done[exercise.id] = { ok: isPerfect, at: data.count };
    this.#store.save();
  }

  reset() {
    Object.assign(this.#store.data, { done: {}, count: 0 });
    this.#store.save();
  }

  /** Primeiro os que tiveram erro e já descansaram; depois os novos; por fim, os mais antigos. */
  pickNext(exercises, current) {
    const others = exercises.filter(exercise => exercise !== current);
    const withMistakes = others.filter(exercise => this.isDone(exercise) && !this.isPerfect(exercise));
    const due = withMistakes.filter(exercise => this.#store.data.count - this.#resultOf(exercise).at >= EXERCISES_BEFORE_RETRY);
    if (due.length) return this.#oldest(due);
    const fresh = others.filter(exercise => !this.isDone(exercise));
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    return this.#oldest(withMistakes) || this.#oldest(others) || current;
  }

  #resultOf({ id }) {
    return this.#store.data.done[id];
  }

  #oldest(exercises) {
    return [...exercises].sort((a, b) => this.#resultOf(a).at - this.#resultOf(b).at)[0];
  }
}
