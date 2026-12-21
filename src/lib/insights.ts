/** Ideas feed helpers: mixing built-in and own ideas, stash collections, daily goal. */

import type { InsightRef, OwnInsight, PersistedState, StashEntry } from '../types';

export const GENERAL_COLLECTION = 'General';
export const MAX_INSIGHT_LENGTH = 400;
export const MAX_SOURCE_LENGTH = 120;
export const MAX_COLLECTION_LENGTH = 40;

export interface TopicInfo {
  eraId: string;
  eraTitle: string;
  topicTitle: string;
}

/** Own ideas first (newest first), then the built-in ideas in library order. */
export function buildFeed(
  builtin: InsightRef[],
  own: OwnInsight[],
  topicInfo: (topicId: string) => TopicInfo | null,
): InsightRef[] {
  const ownRefs: InsightRef[] = [...own].reverse().map((item) => {
    const info = item.topicId ? topicInfo(item.topicId) : null;
    return {
      id: item.id,
      text: item.text,
      source: item.source,
      eraId: info?.eraId ?? null,
      eraTitle: info?.eraTitle ?? null,
      topicId: info ? item.topicId ?? null : null,
      topicTitle: info?.topicTitle ?? null,
      own: true,
      createdAt: item.createdAt,
    };
  });
  return [...ownRefs, ...builtin];
}

export function ideasReadOn(
  state: Pick<PersistedState, 'ideasRead'>,
  date: string,
): number {
  return state.ideasRead[date]?.length ?? 0;
}

/** How many days hit the daily idea goal (goal of at least 1). */
export function daysMeetingGoal(
  state: Pick<PersistedState, 'ideasRead'>,
  dailyIdeas: number,
): number {
  const goal = Math.max(1, Math.round(dailyIdeas));
  let count = 0;
  for (const ids of Object.values(state.ideasRead)) {
    if (ids.length >= goal) count += 1;
  }
  return count;
}

/** Collections currently used in the stash, General first, then alphabetical. */
export function stashCollections(stash: Record<string, StashEntry>): string[] {
  const set = new Set<string>();
  for (const entry of Object.values(stash)) set.add(entry.collection || GENERAL_COLLECTION);
  set.delete(GENERAL_COLLECTION);
  return [GENERAL_COLLECTION, ...[...set].sort((a, b) => a.localeCompare(b))];
}

export function cleanCollection(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_COLLECTION_LENGTH);
  return cleaned || GENERAL_COLLECTION;
}

export function cleanInsightText(raw: string): string {
  return raw.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_INSIGHT_LENGTH);
}

export function cleanSource(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_SOURCE_LENGTH);
}
