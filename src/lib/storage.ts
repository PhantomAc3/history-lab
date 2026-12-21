/** Local persistence: localStorage load/save plus validated JSON import/export. */

import { addDays, todayISO } from './date';
import { cleanCollection, cleanInsightText, cleanSource, GENERAL_COLLECTION } from './insights';
import type {
  CardProgress,
  DilemmaResult,
  ExamAttempt,
  OwnInsight,
  PersistedState,
  Quality,
  QuizLog,
  ReviewLog,
  Settings,
  StashEntry,
  StoryRead,
} from '../types';

export const STORAGE_KEY = 'history-lab.v1';
export const BACKUP_APP_ID = 'history-lab';
export const MAX_LOGS = 2000;
export const MAX_STASH = 2000;
export const MAX_OWN_INSIGHTS = 300;
export const MAX_DILEMMA_LOGS = 500;
export const MAX_EXAM_LOGS = 300;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultSettings(): Settings {
  return { newPerSession: 10, sessionSize: 30, dailyIdeas: 3 };
}

export function defaultState(): PersistedState {
  return {
    version: 1,
    progress: {},
    reviews: [],
    quizLog: [],
    days: {},
    settings: defaultSettings(),
    stash: {},
    dismissed: {},
    ideasRead: {},
    ownInsights: [],
    storiesRead: {},
    dilemmas: [],
    exams: [],
  };
}

function getStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadState(storage: StorageLike | null = getStorage()): PersistedState {
  if (!storage) return defaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const result = parseImported(raw);
    return result.state ?? defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(
  state: PersistedState,
  storage: StorageLike | null = getStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Quota exceeded or private-mode restrictions: the app keeps working in memory.
    return false;
  }
}

/* -------------------------------------------------------------- import/export */

export interface ImportResult {
  ok: boolean;
  state?: PersistedState;
  warnings: string[];
  error?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  );
}

/** Validate an untrusted object into a PersistedState, collecting warnings. */
export function validateState(input: unknown): { state?: PersistedState; warnings: string[]; error?: string } {
  const warnings: string[] = [];
  if (!isRecord(input)) return { warnings, error: 'Backup is not a JSON object.' };

  const source = isRecord(input.data) && input.app === BACKUP_APP_ID ? input.data : input;
  if (source.version !== 1) {
    return { warnings, error: `Unsupported backup version: ${String(source.version)}. Expected 1.` };
  }

  const state = defaultState();

  // progress
  if (isRecord(source.progress)) {
    const entries = Object.entries(source.progress).slice(0, 50_000);
    for (const [key, raw] of entries) {
      if (!isRecord(raw)) {
        warnings.push(`Skipped progress "${key}": not an object.`);
        continue;
      }
      const cardId = typeof raw.cardId === 'string' && raw.cardId ? raw.cardId : key;
      const lastReviewed = isIsoDate(raw.lastReviewed) ? raw.lastReviewed : null;
      const due = isIsoDate(raw.due) ? raw.due : lastReviewed ? addDays(lastReviewed, 1) : null;
      if (!lastReviewed || !due) {
        warnings.push(`Skipped progress "${key}": missing a valid review date.`);
        continue;
      }
      const quality = clamp(Math.round(asNumber(raw.lastQuality, 3)), 0, 5) as Quality;
      const item: CardProgress = {
        cardId,
        ef: Math.max(1.3, asNumber(raw.ef, 2.5)),
        interval: Math.max(0, Math.round(asNumber(raw.interval, 1))),
        repetitions: Math.max(0, Math.round(asNumber(raw.repetitions, 0))),
        lapses: Math.max(0, Math.round(asNumber(raw.lapses, 0))),
        due,
        lastReviewed,
        lastQuality: quality,
      };
      state.progress[cardId] = item;
    }
  } else if (source.progress !== undefined) {
    warnings.push('Ignored "progress": expected an object keyed by card id.');
  }

  // reviews
  if (Array.isArray(source.reviews)) {
    for (const raw of source.reviews) {
      if (!isRecord(raw)) continue;
      if (typeof raw.cardId !== 'string' || typeof raw.at !== 'string' || typeof raw.eraId !== 'string') continue;
      const quality = clamp(Math.round(asNumber(raw.quality, 3)), 0, 5) as Quality;
      state.reviews.push({ cardId: raw.cardId, eraId: raw.eraId, at: raw.at, quality });
    }
    state.reviews = state.reviews.slice(-MAX_LOGS);
  }

  // quizLog
  if (Array.isArray(source.quizLog)) {
    for (const raw of source.quizLog) {
      if (!isRecord(raw)) continue;
      if (typeof raw.topicId !== 'string' || typeof raw.itemId !== 'string' || typeof raw.at !== 'string') continue;
      const entry: QuizLog = { topicId: raw.topicId, itemId: raw.itemId, correct: Boolean(raw.correct), at: raw.at };
      state.quizLog.push(entry);
    }
    state.quizLog = state.quizLog.slice(-MAX_LOGS);
  }

  // activity days
  if (isRecord(source.days)) {
    for (const [date, count] of Object.entries(source.days)) {
      if (!isIsoDate(date)) continue;
      const n = Math.round(asNumber(count, 0));
      if (n > 0) state.days[date] = n;
    }
  }

  // settings
  if (isRecord(source.settings)) {
    state.settings = {
      newPerSession: clamp(Math.round(asNumber(source.settings.newPerSession, 10)), 0, 50),
      sessionSize: clamp(Math.round(asNumber(source.settings.sessionSize, 30)), 5, 100),
      dailyIdeas: clamp(Math.round(asNumber(source.settings.dailyIdeas, 3)), 1, 20),
    };
  }

  // stash (ideas feed)
  if (isRecord(source.stash)) {
    let kept = 0;
    for (const [insightId, raw] of Object.entries(source.stash)) {
      if (kept >= MAX_STASH) break;
      if (!insightId || !isRecord(raw)) continue;
      const savedAt = typeof raw.savedAt === 'string' && raw.savedAt ? raw.savedAt : new Date(0).toISOString();
      const collection = cleanCollection(typeof raw.collection === 'string' ? raw.collection : GENERAL_COLLECTION);
      state.stash[insightId] = { insightId, collection, savedAt };
      kept += 1;
    }
  } else if (source.stash !== undefined) {
    warnings.push('Ignored "stash": expected an object keyed by idea id.');
  }

  // dismissed ideas
  if (isRecord(source.dismissed)) {
    let kept = 0;
    for (const [insightId, date] of Object.entries(source.dismissed)) {
      if (kept >= MAX_STASH) break;
      if (!insightId || !isIsoDate(date)) continue;
      state.dismissed[insightId] = date;
      kept += 1;
    }
  }

  // ideas read per day (daily goal)
  if (isRecord(source.ideasRead)) {
    let days = 0;
    for (const [date, ids] of Object.entries(source.ideasRead)) {
      if (days >= 4000) break;
      if (!isIsoDate(date) || !Array.isArray(ids)) continue;
      const clean = [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))].slice(0, 500);
      if (clean.length === 0) continue;
      state.ideasRead[date] = clean;
      days += 1;
    }
  }

  // learner-published ideas
  if (Array.isArray(source.ownInsights)) {
    const seen = new Set<string>();
    for (const raw of source.ownInsights) {
      if (state.ownInsights.length >= MAX_OWN_INSIGHTS) break;
      if (!isRecord(raw)) continue;
      const id = typeof raw.id === 'string' ? raw.id.trim() : '';
      const text = cleanInsightText(typeof raw.text === 'string' ? raw.text : '');
      if (!id || !text || seen.has(id)) continue;
      seen.add(id);
      const sourceLabel = typeof raw.source === 'string' ? cleanSource(raw.source) : '';
      const topicId = typeof raw.topicId === 'string' && raw.topicId.trim() ? raw.topicId.trim() : undefined;
      const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : new Date(0).toISOString();
      const item: OwnInsight = {
        id,
        text,
        ...(sourceLabel ? { source: sourceLabel } : {}),
        ...(topicId ? { topicId } : {}),
        createdAt,
      };
      state.ownInsights.push(item);
    }
  }

  // stories finished
  if (isRecord(source.storiesRead)) {
    for (const [storyId, raw] of Object.entries(source.storiesRead)) {
      if (!storyId || !isRecord(raw) || !isIsoDate(raw.date)) continue;
      const at = typeof raw.at === 'string' && raw.at ? raw.at : `${raw.date}T00:00:00.000Z`;
      state.storiesRead[storyId] = { storyId, date: raw.date, at };
    }
  }

  // dilemma runs
  if (Array.isArray(source.dilemmas)) {
    for (const raw of source.dilemmas) {
      if (!isRecord(raw)) continue;
      if (typeof raw.id !== 'string' || !raw.id.trim() || typeof raw.dilemmaId !== 'string' || !raw.dilemmaId.trim()) continue;
      if (!isIsoDate(raw.date)) continue;
      const path = Array.isArray(raw.path) ? raw.path.filter((value): value is string => typeof value === 'string') : [];
      const profile: Record<string, number> = {};
      if (isRecord(raw.profile)) {
        for (const [valueId, score] of Object.entries(raw.profile)) {
          if (typeof score === 'number' && Number.isFinite(score)) profile[valueId] = Math.round(score);
        }
      }
      const item: DilemmaResult = {
        id: raw.id.trim(),
        dilemmaId: raw.dilemmaId.trim(),
        date: raw.date,
        at: typeof raw.at === 'string' && raw.at ? raw.at : `${raw.date}T00:00:00.000Z`,
        path,
        profile,
      };
      state.dilemmas.push(item);
    }
    state.dilemmas = state.dilemmas.slice(-MAX_DILEMMA_LOGS);
  }

  // practice exam attempts
  if (Array.isArray(source.exams)) {
    for (const raw of source.exams) {
      if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim() || !isIsoDate(raw.date)) continue;
      const total = Math.max(0, Math.round(asNumber(raw.total, 0)));
      const correct = clamp(Math.round(asNumber(raw.correct, 0)), 0, total);
      const answered = clamp(Math.round(asNumber(raw.answered, correct)), 0, total);
      const byTopic: ExamAttempt['byTopic'] = {};
      if (isRecord(raw.byTopic)) {
        for (const [topicId, bucket] of Object.entries(raw.byTopic)) {
          if (!isRecord(bucket)) continue;
          const bucketTotal = Math.max(0, Math.round(asNumber(bucket.total, 0)));
          byTopic[topicId] = {
            correct: clamp(Math.round(asNumber(bucket.correct, 0)), 0, bucketTotal),
            total: bucketTotal,
          };
        }
      }
      const attempt: ExamAttempt = {
        id: raw.id.trim(),
        at: typeof raw.at === 'string' && raw.at ? raw.at : `${raw.date}T00:00:00.000Z`,
        date: raw.date,
        scope: typeof raw.scope === 'string' && raw.scope.trim() ? raw.scope.trim() : 'all',
        total,
        answered,
        correct,
        durationSec: Math.max(0, Math.round(asNumber(raw.durationSec, 0))),
        byTopic,
        wrongItemIds: Array.isArray(raw.wrongItemIds)
          ? raw.wrongItemIds.filter((value): value is string => typeof value === 'string')
          : [],
      };
      state.exams.push(attempt);
    }
    state.exams = state.exams.slice(-MAX_EXAM_LOGS);
  }

  return { state, warnings };
}

/** Parse a backup file or pasted JSON text. */
export function parseImported(raw: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, warnings: [], error: 'That is not valid JSON.' };
  }
  const { state, warnings, error } = validateState(parsed);
  if (!state) return { ok: false, warnings, error };
  return { ok: true, state, warnings };
}

/** Serialise a backup with a small envelope so the file is self-describing. */
export function exportPayload(state: PersistedState, now: Date = new Date()): string {
  return JSON.stringify(
    { app: BACKUP_APP_ID, exportedAt: now.toISOString(), data: state },
    null,
    2,
  );
}

/**
 * Combine two states (e.g. laptop + phone backups).
 * Progress: the more recently reviewed record wins.
 * Logs: union, de-duplicated. Activity counts: summed per day.
 */
export function mergeStates(current: PersistedState, incoming: PersistedState): PersistedState {
  const progress: Record<string, CardProgress> = { ...current.progress };
  for (const [cardId, theirs] of Object.entries(incoming.progress)) {
    const ours = progress[cardId];
    if (!ours || theirs.lastReviewed > ours.lastReviewed) progress[cardId] = theirs;
  }

  const dedupe = <T>(items: T[], key: (item: T) => string): T[] => {
    const seen = new Set<string>();
    return items
      .slice()
      .sort((a, b) => key(a).localeCompare(key(b)))
      .filter((item) => {
        const k = key(item);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  };

  const reviews: ReviewLog[] = dedupe(
    [...current.reviews, ...incoming.reviews],
    (r) => `${r.cardId}|${r.at}`,
  ).slice(-MAX_LOGS);

  const quizLog: QuizLog[] = dedupe(
    [...current.quizLog, ...incoming.quizLog],
    (q) => `${q.topicId}|${q.itemId}|${q.at}`,
  ).slice(-MAX_LOGS);

  const days: Record<string, number> = { ...current.days };
  for (const [date, count] of Object.entries(incoming.days)) {
    days[date] = Math.max(days[date] ?? 0, count);
  }

  // Stash: keep the more recently saved copy of each idea.
  const stash: Record<string, StashEntry> = { ...current.stash };
  for (const [insightId, theirs] of Object.entries(incoming.stash)) {
    const ours = stash[insightId];
    if (!ours || theirs.savedAt > ours.savedAt) stash[insightId] = theirs;
  }

  // Dismissed: keep the earliest dismissal so a later backup doesn't resurrect it.
  const dismissed: Record<string, string> = { ...current.dismissed };
  for (const [insightId, date] of Object.entries(incoming.dismissed)) {
    if (!dismissed[insightId] || date < dismissed[insightId]) dismissed[insightId] = date;
  }

  // Ideas read per day: union of ids for each day.
  const ideasRead: Record<string, string[]> = { ...current.ideasRead };
  for (const [date, ids] of Object.entries(incoming.ideasRead)) {
    ideasRead[date] = [...new Set([...(ideasRead[date] ?? []), ...ids])].slice(0, 500);
  }

  const ownInsights = dedupe(
    [...current.ownInsights, ...incoming.ownInsights],
    (item) => item.id,
  )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-MAX_OWN_INSIGHTS);

  // Stories: keep the first completion date for each story.
  const storiesRead: Record<string, StoryRead> = { ...current.storiesRead };
  for (const [storyId, theirs] of Object.entries(incoming.storiesRead)) {
    const ours = storiesRead[storyId];
    if (!ours || theirs.date < ours.date) storiesRead[storyId] = theirs;
  }

  const dilemmas = dedupe([...current.dilemmas, ...incoming.dilemmas], (item) => item.id)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-MAX_DILEMMA_LOGS);

  const exams = dedupe([...current.exams, ...incoming.exams], (item) => item.id)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-MAX_EXAM_LOGS);

  return {
    version: 1,
    progress,
    reviews,
    quizLog,
    days,
    settings: incoming.settings,
    stash,
    dismissed,
    ideasRead,
    ownInsights,
    storiesRead,
    dilemmas,
    exams,
  };
}

export function backupFileName(now: Date = new Date()): string {
  return `history-lab-backup-${todayISO(now)}.json`;
}
