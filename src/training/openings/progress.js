import { ProgressStore } from '../../shared/progress-store.js';
import { StorageKey } from '../../shared/storage.js';

const NEW_LINE = Object.freeze({ learned: false, mastered: false, best: null, runs: 0 });

/** Formato gravado: { [curso]: { [linha]: { learned, mastered, best, runs } } }. */
export class OpeningProgress {
  #store;

  constructor({ onReload }) {
    this.#store = new ProgressStore(StorageKey.COURSES, { onReload });
  }

  of(course, line) {
    return this.#store.data[course.id]?.[line.id] || NEW_LINE;
  }

  count(course, field) {
    return course.lines.filter(line => this.of(course, line)[field]).length;
  }

  recordLearning(course, line) {
    this.#update(course, line, { learned: true });
  }

  recordPractice(course, line, mistakes) {
    const { mastered, best, runs } = this.of(course, line);
    this.#update(course, line, {
      learned: true,
      mastered: mastered || mistakes === 0,
      best: best === null ? mistakes : Math.min(best, mistakes),
      runs: runs + 1,
    });
  }

  reset(course) {
    delete this.#store.data[course.id];
    this.#store.save();
  }

  #update(course, line, changes) {
    const { data } = this.#store;
    data[course.id] = { ...data[course.id], [line.id]: { ...this.of(course, line), ...changes } };
    this.#store.save();
  }
}
