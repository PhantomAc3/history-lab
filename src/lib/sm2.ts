/**
 * SM-2 spaced repetition (SuperMemo 2, Wozniak 1987) — pure functions only.
 *
 * Grading scale used by the UI:
 *   1 Again · 3 Hard · 4 Good · 5 Easy
 * (2 and 0 are supported for completeness, e.g. a wrong quiz answer.)
 *
 * Rules implemented:
 *   - q < 3  → lapse: repetitions reset, interval 1 day, lapses + 1.
 *   - q >= 3 → repetitions + 1; intervals 1, 6, then round(previous × EF).
 *   - EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02)), clamped to >= 1.3.
 *
 * Deliberate simplification: SM-2 has no sub-day learning steps. Cards graded
 * "Again" are re-queued inside the current session by the study screen, while
 * the scheduler itself only ever works in whole days. That keeps this module
 * deterministic and easy to test.
 */

import { addDays } from './date';
import type { CardProgress, Quality } from '../types';

export const INITIAL_EF = 2.5;
export const MIN_EF = 1.3;
export const MAX_INTERVAL_DAYS = 3650;

export const GRADE = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
} as const satisfies Record<string, Quality>;

export function nextEf(ef: number, quality: Quality): number {
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  return Math.max(MIN_EF, Number((ef + delta).toFixed(4)));
}

export interface ScheduleInput {
  cardId: string;
  ef?: number;
  interval?: number;
  repetitions?: number;
  lapses?: number;
}

export function schedule(
  previous: CardProgress | ScheduleInput | null,
  quality: Quality,
  today: string,
): CardProgress {
  const cardId = previous?.cardId ?? '';
  if (!cardId) throw new Error('schedule() needs a cardId');

  const ef = previous?.ef ?? INITIAL_EF;
  const interval = previous?.interval ?? 0;
  const repetitions = previous?.repetitions ?? 0;
  const lapses = previous?.lapses ?? 0;

  if (quality < 3) {
    return {
      cardId,
      ef: nextEf(ef, quality),
      interval: 1,
      repetitions: 0,
      lapses: lapses + 1,
      due: addDays(today, 1),
      lastReviewed: today,
      lastQuality: quality,
    };
  }

  const nextRepetitions = repetitions + 1;
  let nextInterval: number;
  if (nextRepetitions === 1) nextInterval = 1;
  else if (nextRepetitions === 2) nextInterval = 6;
  else nextInterval = Math.round(interval * ef);

  nextInterval = Math.min(MAX_INTERVAL_DAYS, Math.max(1, nextInterval));

  return {
    cardId,
    ef: nextEf(ef, quality),
    interval: nextInterval,
    repetitions: nextRepetitions,
    lapses,
    due: addDays(today, nextInterval),
    lastReviewed: today,
    lastQuality: quality,
  };
}

export function isDue(progress: CardProgress | undefined, today: string): boolean {
  return Boolean(progress && progress.due <= today);
}

export function isMissed(progress: CardProgress | undefined): boolean {
  return Boolean(progress && (progress.lastQuality < 3 || progress.lapses > 0));
}

/** Human interval label used on review buttons and stats. */
export function formatInterval(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  if (days < 365) {
    const months = Math.round(days / 30);
    return months === 1 ? '1 month' : `${months} months`;
  }
  const years = Math.round((days / 365) * 10) / 10;
  return years === 1 ? '1 year' : `${years} years`;
}

/** Preview the next interval for each grade, so the UI can label the buttons. */
export function previewIntervals(
  progress: CardProgress | null,
  today: string,
): Record<keyof typeof GRADE, string> {
  const out = {} as Record<keyof typeof GRADE, string>;
  (Object.keys(GRADE) as Array<keyof typeof GRADE>).forEach((key) => {
    out[key] = formatInterval(schedule(progress ?? { cardId: 'preview' }, GRADE[key], today).interval);
  });
  return out;
}
