/** Derived study metrics: streaks, per-era completion, missed concepts. */

import { addDays, daysBetween, todayISO } from './date';
import { isDue, isMissed } from './sm2';
import type { CardProgress, CardRef, Era } from '../types';

export function computeStreak(days: Record<string, number>, today: string = todayISO()): number {
  const active = (iso: string) => (days[iso] ?? 0) > 0;
  let cursor: string;
  if (active(today)) cursor = today;
  else if (active(addDays(today, -1))) cursor = addDays(today, -1);
  else return 0;

  let streak = 0;
  while (active(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeLongestStreak(days: Record<string, number>): number {
  const dates = Object.keys(days)
    .filter((iso) => (days[iso] ?? 0) > 0)
    .sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of dates) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    previous = date;
    best = Math.max(best, run);
  }
  return best;
}

export interface EraStats {
  total: number;
  studied: number;
  mastered: number;
  due: number;
  fresh: number;
  missed: number;
  percent: number;
}

export function eraStats(
  era: Era,
  progress: Record<string, CardProgress>,
  today: string = todayISO(),
): EraStats {
  let total = 0;
  let studied = 0;
  let mastered = 0;
  let due = 0;
  let fresh = 0;
  let missed = 0;

  for (const topic of era.topics) {
    for (const card of topic.cards) {
      total += 1;
      const item = progress[card.id];
      if (!item) {
        fresh += 1;
        continue;
      }
      studied += 1;
      if (item.interval >= 21) mastered += 1;
      if (isDue(item, today)) due += 1;
      if (isMissed(item)) missed += 1;
    }
  }

  return {
    total,
    studied,
    mastered,
    due,
    fresh,
    missed,
    percent: total === 0 ? 0 : Math.round((studied / total) * 100),
  };
}

export interface MissedConcept {
  ref: CardRef;
  progress: CardProgress;
  severity: number;
}

export function missedConcepts(
  refs: CardRef[],
  progress: Record<string, CardProgress>,
  eraId?: string | null,
): MissedConcept[] {
  const out: MissedConcept[] = [];
  for (const ref of refs) {
    if (eraId && ref.eraId !== eraId) continue;
    const item = progress[ref.card.id];
    if (!item || !isMissed(item)) continue;
    out.push({
      ref,
      progress: item,
      severity: item.lapses * 2 + (3 - Math.min(3, item.lastQuality)),
    });
  }
  return out.sort(
    (a, b) =>
      b.severity - a.severity ||
      a.progress.due.localeCompare(b.progress.due) ||
      a.ref.card.prompt.localeCompare(b.ref.card.prompt),
  );
}

export interface ActivityDay {
  date: string;
  count: number;
}

/** Last `length` days, oldest first, including empty days. */
export function activitySeries(
  days: Record<string, number>,
  today: string = todayISO(),
  length = 30,
): ActivityDay[] {
  const out: ActivityDay[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    out.push({ date, count: days[date] ?? 0 });
  }
  return out;
}

export interface OverallStats {
  reviews: number;
  cardsStudied: number;
  due: number;
  fresh: number;
  mastered: number;
  streak: number;
  longestStreak: number;
  accuracy: number | null;
}

export function overallStats(
  refs: CardRef[],
  progress: Record<string, CardProgress>,
  days: Record<string, number>,
  quizLog: Array<{ correct: boolean }>,
  today: string = todayISO(),
): OverallStats {
  let due = 0;
  let fresh = 0;
  let mastered = 0;
  for (const ref of refs) {
    const item = progress[ref.card.id];
    if (!item) {
      fresh += 1;
      continue;
    }
    if (isDue(item, today)) due += 1;
    if (item.interval >= 21) mastered += 1;
  }

  const reviews = Object.values(days).reduce((sum, n) => sum + n, 0);
  const accuracy =
    quizLog.length === 0
      ? null
      : Math.round((quizLog.filter((entry) => entry.correct).length / quizLog.length) * 100);

  return {
    reviews,
    cardsStudied: Object.keys(progress).length,
    due,
    fresh,
    mastered,
    streak: computeStreak(days, today),
    longestStreak: computeLongestStreak(days),
    accuracy,
  };
}
