/** Builds a study queue from content + saved progress. */

import { isDue, isMissed } from './sm2';
import type { CardProgress, CardRef } from '../types';

export type SessionMode = 'due' | 'new' | 'missed' | 'all';

export interface SessionCard extends CardRef {
  progress?: CardProgress;
}

export interface SessionOptions {
  mode: SessionMode;
  eraId?: string | null;
  topicId?: string | null;
  /** Hard cap on the number of cards returned. */
  limit?: number;
  /** How many never-studied cards may be introduced (due/all modes). */
  newLimit?: number;
}

export function buildSession(
  refs: CardRef[],
  progress: Record<string, CardProgress>,
  today: string,
  options: SessionOptions,
): SessionCard[] {
  const { mode, eraId = null, topicId = null, limit = 40, newLimit = 10 } = options;

  const scoped = refs.filter(
    (ref) =>
      (!eraId || ref.eraId === eraId) && (!topicId || ref.topicId === topicId),
  );

  const withProgress: SessionCard[] = scoped.map((ref) => ({
    ...ref,
    progress: progress[ref.card.id],
  }));

  const fresh = withProgress.filter((item) => !item.progress);
  const due = withProgress
    .filter((item) => isDue(item.progress, today))
    .sort(
      (a, b) =>
        (a.progress?.due ?? '').localeCompare(b.progress?.due ?? '') ||
        (a.progress?.lastReviewed ?? '').localeCompare(b.progress?.lastReviewed ?? ''),
    );

  let queue: SessionCard[];

  switch (mode) {
    case 'new':
      queue = fresh;
      break;
    case 'missed':
      queue = withProgress
        .filter((item) => isMissed(item.progress))
        .sort(
          (a, b) =>
            (b.progress?.lapses ?? 0) - (a.progress?.lapses ?? 0) ||
            (a.progress?.lastQuality ?? 0) - (b.progress?.lastQuality ?? 0) ||
            (a.progress?.lastReviewed ?? '').localeCompare(b.progress?.lastReviewed ?? ''),
        );
      break;
    case 'all':
      queue = [...due, ...fresh, ...withProgress.filter((item) => item.progress && !isDue(item.progress, today))];
      break;
    case 'due':
    default:
      queue = [...due, ...fresh.slice(0, Math.max(0, newLimit))];
      break;
  }

  return queue.slice(0, Math.max(0, limit));
}

export function countDue(
  refs: CardRef[],
  progress: Record<string, CardProgress>,
  today: string,
  eraId?: string | null,
): { due: number; fresh: number } {
  let due = 0;
  let fresh = 0;
  for (const ref of refs) {
    if (eraId && ref.eraId !== eraId) continue;
    const item = progress[ref.card.id];
    if (!item) fresh += 1;
    else if (isDue(item, today)) due += 1;
  }
  return { due, fresh };
}
