/** Pure state transitions — kept separate from React so they are easy to test. */

import { toISODate } from '../lib/date';
import { cleanCollection, cleanInsightText, cleanSource, GENERAL_COLLECTION } from '../lib/insights';
import { schedule } from '../lib/sm2';
import {
  MAX_DILEMMA_LOGS,
  MAX_EXAM_LOGS,
  MAX_LOGS,
  MAX_OWN_INSIGHTS,
} from '../lib/storage';
import type {
  DilemmaResult,
  ExamAttempt,
  OwnInsight,
  PersistedState,
  Quality,
  QuizItem,
  Settings,
  StashEntry,
  StoryRead,
} from '../types';

function bumpDay(days: Record<string, number>, today: string, by = 1): Record<string, number> {
  return { ...days, [today]: (days[today] ?? 0) + by };
}

/** Grade a flashcard and advance its SM-2 schedule. */
export function applyGrade(
  state: PersistedState,
  cardId: string,
  eraId: string,
  quality: Quality,
  now: Date = new Date(),
): PersistedState {
  const today = toISODate(now);
  const previous = state.progress[cardId] ?? null;
  const next = schedule(previous ?? { cardId }, quality, today);
  const review = { cardId, eraId, at: now.toISOString(), quality };

  return {
    ...state,
    progress: { ...state.progress, [cardId]: next },
    reviews: [...state.reviews, review].slice(-MAX_LOGS),
    days: bumpDay(state.days, today),
  };
}

/**
 * Record a quiz answer. When the quiz item is linked to a flashcard, the answer
 * grades that card too (correct → 4, wrong → 1), so quizzes and SRS stay in sync.
 */
export function applyQuizAnswer(
  state: PersistedState,
  topicId: string,
  item: QuizItem,
  correct: boolean,
  now: Date = new Date(),
): PersistedState {
  const today = toISODate(now);
  const at = now.toISOString();
  let next: PersistedState = {
    ...state,
    quizLog: [...state.quizLog, { topicId, itemId: item.id, correct, at }].slice(-MAX_LOGS),
    days: bumpDay(state.days, today),
  };

  if (item.cardId) {
    // Card linked to this quiz item: grade it (correct → Good, wrong → Again).
    const quality: Quality = correct ? 4 : 1;
    const previous = state.progress[item.cardId];
    const graded = schedule(
      previous ? { ...previous, cardId: item.cardId } : { cardId: item.cardId },
      quality,
      today,
    );
    next = {
      ...next,
      progress: { ...next.progress, [item.cardId]: graded },
      reviews: [...next.reviews, { cardId: item.cardId, eraId: '', at, quality }].slice(-MAX_LOGS),
    };
  }

  return next;
}

export function updateSettings(state: PersistedState, patch: Partial<Settings>): PersistedState {
  return { ...state, settings: { ...state.settings, ...patch } };
}

/** Wipe study progress and activity, keeping settings and learner-written ideas. */
export function resetProgress(state: PersistedState): PersistedState {
  return {
    version: 1,
    progress: {},
    reviews: [],
    quizLog: [],
    days: {},
    settings: state.settings,
    stash: {},
    dismissed: {},
    ideasRead: {},
    ownInsights: state.ownInsights,
    storiesRead: {},
    dilemmas: [],
    exams: [],
  };
}

/* ------------------------------------------------------------- ideas feed */

/** Count an idea as read today (once per day). */
export function markIdeaRead(
  state: PersistedState,
  insightId: string,
  now: Date = new Date(),
): PersistedState {
  const date = toISODate(now);
  const ids = state.ideasRead[date] ?? [];
  if (ids.includes(insightId)) return state;
  return { ...state, ideasRead: { ...state.ideasRead, [date]: [...ids, insightId] } };
}

/** Save an idea to the stash (also counts as reading it today). */
export function stashIdea(
  state: PersistedState,
  insightId: string,
  collection: string = GENERAL_COLLECTION,
  now: Date = new Date(),
): PersistedState {
  const entry: StashEntry = {
    insightId,
    collection: cleanCollection(collection),
    savedAt: now.toISOString(),
  };
  const next = markIdeaRead(state, insightId, now);
  return { ...next, stash: { ...next.stash, [insightId]: entry } };
}

export function unstashIdea(state: PersistedState, insightId: string): PersistedState {
  if (!state.stash[insightId]) return state;
  const stash = { ...state.stash };
  delete stash[insightId];
  return { ...state, stash };
}

export function moveStashedIdea(
  state: PersistedState,
  insightId: string,
  collection: string,
): PersistedState {
  const existing = state.stash[insightId];
  if (!existing) return state;
  const cleaned = cleanCollection(collection);
  if (cleaned === existing.collection) return state;
  return {
    ...state,
    stash: { ...state.stash, [insightId]: { ...existing, collection: cleaned } },
  };
}

/** Hide an idea from the feed ("not for me"). It also counts as read today. */
export function dismissIdea(
  state: PersistedState,
  insightId: string,
  now: Date = new Date(),
): PersistedState {
  const next = markIdeaRead(state, insightId, now);
  return { ...next, dismissed: { ...next.dismissed, [insightId]: toISODate(now) } };
}

export interface PublishInsightInput {
  text: string;
  source?: string;
  topicId?: string;
}

/** Publish the learner's own idea. Empty text is ignored. */
export function publishInsight(
  state: PersistedState,
  input: PublishInsightInput,
  now: Date = new Date(),
): PersistedState {
  const text = cleanInsightText(input.text);
  if (!text) return state;
  const source = cleanSource(input.source ?? '');
  const topicId = input.topicId?.trim();
  const item: OwnInsight = {
    id: `own-${now.getTime().toString(36)}-${state.ownInsights.length + 1}`,
    text,
    ...(source ? { source } : {}),
    ...(topicId ? { topicId } : {}),
    createdAt: now.toISOString(),
  };
  const next = markIdeaRead(state, item.id, now);
  return { ...next, ownInsights: [...next.ownInsights, item].slice(-MAX_OWN_INSIGHTS) };
}

/** Remove one of the learner's own ideas everywhere it appears. */
export function deleteOwnInsight(state: PersistedState, id: string): PersistedState {
  if (!state.ownInsights.some((item) => item.id === id)) return state;
  const stash = { ...state.stash };
  const dismissed = { ...state.dismissed };
  delete stash[id];
  delete dismissed[id];
  const ideasRead: Record<string, string[]> = {};
  for (const [date, ids] of Object.entries(state.ideasRead)) {
    const filtered = ids.filter((entry) => entry !== id);
    if (filtered.length > 0) ideasRead[date] = filtered;
  }
  return {
    ...state,
    ownInsights: state.ownInsights.filter((item) => item.id !== id),
    stash,
    dismissed,
    ideasRead,
  };
}

/* ---------------------------------------------------------- daily story */

/** Mark a story as finished. First completion counts toward the activity calendar. */
export function markStoryRead(
  state: PersistedState,
  storyId: string,
  now: Date = new Date(),
): PersistedState {
  if (state.storiesRead[storyId]) return state;
  const date = toISODate(now);
  const record: StoryRead = { storyId, date, at: now.toISOString() };
  return {
    ...state,
    storiesRead: { ...state.storiesRead, [storyId]: record },
    days: bumpDay(state.days, date),
  };
}

/* ------------------------------------------------------------- dilemmas */

export interface DilemmaRunInput {
  dilemmaId: string;
  path: string[];
  profile: Record<string, number>;
}

/** Save a completed dilemma run and count the day as active. */
export function recordDilemma(
  state: PersistedState,
  input: DilemmaRunInput,
  now: Date = new Date(),
): PersistedState {
  const date = toISODate(now);
  const result: DilemmaResult = {
    id: `dl-${now.getTime().toString(36)}-${state.dilemmas.length + 1}`,
    dilemmaId: input.dilemmaId,
    date,
    at: now.toISOString(),
    path: [...input.path],
    profile: { ...input.profile },
  };
  return {
    ...state,
    dilemmas: [...state.dilemmas, result].slice(-MAX_DILEMMA_LOGS),
    days: bumpDay(state.days, date),
  };
}

/* ---------------------------------------------------------------- exams */

export type ExamInput = Omit<ExamAttempt, 'id' | 'at' | 'date'>;

/** Save a completed practice exam attempt. */
export function recordExam(
  state: PersistedState,
  input: ExamInput,
  now: Date = new Date(),
): PersistedState {
  const attempt: ExamAttempt = {
    ...input,
    id: `ex-${now.getTime().toString(36)}-${state.exams.length + 1}`,
    at: now.toISOString(),
    date: toISODate(now),
  };
  return { ...state, exams: [...state.exams, attempt].slice(-MAX_EXAM_LOGS) };
}
