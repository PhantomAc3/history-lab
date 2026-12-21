/** Practice exam construction, grading and score bands. */

import type { QuizRef } from '../types';

export const EXAM_SIZES = [5, 10, 15, 20] as const;
/** Seconds allowed per question in a timed practice exam. */
export const SECONDS_PER_QUESTION = 60;

export function examPool(refs: QuizRef[], scope: string): QuizRef[] {
  return scope === 'all' ? refs : refs.filter((ref) => ref.eraId === scope);
}

/** Fisher–Yates shuffle on a copy (pure; accepts an rng for tests). */
export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Sample up to `size` questions, rotating across topics so one topic cannot
 * dominate the paper. Order is shuffled, so no two exams feel identical.
 */
export function buildExam(
  pool: QuizRef[],
  size: number,
  rng: () => number = Math.random,
): QuizRef[] {
  const byTopic = new Map<string, QuizRef[]>();
  for (const ref of pool) {
    const list = byTopic.get(ref.topicId) ?? [];
    list.push(ref);
    byTopic.set(ref.topicId, list);
  }

  const queues = shuffle([...byTopic.values()], rng).map((list) => shuffle(list, rng));
  const picked: QuizRef[] = [];
  let progressed = true;
  while (picked.length < size && progressed) {
    progressed = false;
    for (const queue of queues) {
      if (queue.length === 0) continue;
      picked.push(queue.shift() as QuizRef);
      progressed = true;
      if (picked.length >= size) break;
    }
  }

  return shuffle(picked, rng);
}

export interface ExamResults {
  total: number;
  answered: number;
  correct: number;
  /** topicId → { correct, total } */
  byTopic: Record<string, { correct: number; total: number }>;
  /** Every item not answered correctly (including unanswered ones). */
  wrongItemIds: string[];
}

/** Grade a completed exam. `answers[itemId]` is true/false, or undefined if unanswered. */
export function gradeExam(
  items: QuizRef[],
  answers: Record<string, boolean | undefined>,
): ExamResults {
  const results: ExamResults = {
    total: items.length,
    answered: 0,
    correct: 0,
    byTopic: {},
    wrongItemIds: [],
  };

  for (const ref of items) {
    const given = answers[ref.item.id];
    const isAnswered = given !== undefined;
    const isCorrect = given === true;

    if (isAnswered) results.answered += 1;
    if (isCorrect) results.correct += 1;
    else results.wrongItemIds.push(ref.item.id);

    const bucket = (results.byTopic[ref.topicId] ??= { correct: 0, total: 0 });
    bucket.total += 1;
    if (isCorrect) bucket.correct += 1;
  }

  return results;
}

export function examPercent(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct / total) * 100);
}

export interface ScoreBand {
  label: string;
  tone: 'sage' | 'brass' | 'clay';
  note: string;
}

export function scoreBand(percent: number): ScoreBand {
  if (percent >= 90) {
    return { label: 'Distinction', tone: 'sage', note: 'You know this material cold.' };
  }
  if (percent >= 75) {
    return { label: 'Strong pass', tone: 'sage', note: 'Solid recall — tidy up the gaps and you are there.' };
  }
  if (percent >= 60) {
    return { label: 'Pass', tone: 'brass', note: 'A working knowledge. Revisit the weak topics below.' };
  }
  if (percent >= 40) {
    return { label: 'Getting there', tone: 'brass', note: 'Half-formed. Review the wrong answers, then try again.' };
  }
  return { label: 'Needs revision', tone: 'clay', note: 'Start with the readings and flashcards, then come back.' };
}

/** 95 → "01:35"; values above an hour keep counting in minutes. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** 125 → "2m 05s" (used for history rows and reports). */
export function formatElapsed(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}
