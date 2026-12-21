/** Shared content + persistence types. */

/* ------------------------------------------------------------------ content */

export type SourceKind = 'public-domain' | 'open-license' | 'reference' | 'own-notes';

export interface SourceNote {
  /** Short human label, e.g. "British Museum — Mesopotamia gallery". */
  label: string;
  kind: SourceKind;
  url?: string;
  /** Why this source is trustworthy / what was taken from it. */
  note?: string;
}

export interface Reading {
  id: string;
  title: string;
  /** Lightweight Markdown: headings, lists, quotes, bold/italic, links. */
  body: string;
  sources?: SourceNote[];
}

export interface Flashcard {
  id: string;
  prompt: string;
  answer: string;
  detail?: string;
  sources?: SourceNote[];
}

export interface QuizBase {
  id: string;
  prompt: string;
  explanation?: string;
  sources?: SourceNote[];
  /** Optional link to a flashcard so quiz answers feed the SRS scheduler. */
  cardId?: string;
}

export interface McqItem extends QuizBase {
  type: 'mcq';
  options: string[];
  answerIndex: number;
}

export interface ShortAnswerItem extends QuizBase {
  type: 'short';
  acceptedAnswers: string[];
}

export type QuizItem = McqItem | ShortAnswerItem;

export interface Topic {
  id: string;
  title: string;
  summary: string;
  tags?: string[];
  readings: Reading[];
  cards: Flashcard[];
  quizzes?: QuizItem[];
}

export type EraPeriod = 'ancient' | 'medieval' | 'modern' | 'regional';

export interface TimelineEvent {
  id: string;
  title: string;
  /** Negative numbers are BCE. */
  year: number;
  /** Optional label when the date is fuzzy, e.g. "c. 1780s". */
  dateLabel?: string;
  summary: string;
  /** IDs of events that contributed to this one (cause → effect links). */
  causes?: string[];
  /** How settled the causal claim is. Defaults to "widely-accepted". */
  certainty?: 'widely-accepted' | 'debated';
  sources?: SourceNote[];
}

export interface Insight {
  id: string;
  /** Topic this idea is attached to (inside the same era file). */
  topicId: string;
  /** The idea itself — one or two sentences that stand alone in the feed. */
  text: string;
  /** Optional extra context revealed under the idea. */
  detail?: string;
  /** Short provenance label, e.g. "Reading: Writing begins with accounting". */
  source?: string;
}

export interface Era {
  schemaVersion: 1;
  id: string;
  title: string;
  shortTitle?: string;
  period: EraPeriod;
  range: { start: number; end: number };
  summary: string;
  topics: Topic[];
  events: TimelineEvent[];
  /** Short standalone ideas shown in the Feed (Deepstash-style cards). */
  insights?: Insight[];
}

/* ---------------------------------------------------------------- dilemmas */

export interface DilemmaValue {
  id: string;
  label: string;
  /** What high scores in this value say about the chooser. */
  description: string;
}

export interface DilemmaChoice {
  id: string;
  text: string;
  /** How much this choice expresses each value id. */
  values: Record<string, number>;
  /** Next scene id, or null to end the dilemma. */
  next: string | null;
  /** Optional immediate consequence shown before continuing. */
  response?: string;
}

export interface DilemmaScene {
  id: string;
  title?: string;
  situation: string;
  choices: DilemmaChoice[];
}

export interface Dilemma {
  schemaVersion: 1;
  id: string;
  title: string;
  subtitle: string;
  eraLabel: string;
  eraId?: string;
  estimatedMinutes: number;
  setting: string;
  start: string;
  values: DilemmaValue[];
  scenes: DilemmaScene[];
  /** What actually happened historically, shown after the player chooses. */
  history: {
    heading: string;
    body: string;
    sources?: SourceNote[];
  };
}

/* -------------------------------------------------------------- persistence */

export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

export interface CardProgress {
  cardId: string;
  /** SM-2 easiness factor, clamped to >= 1.3. */
  ef: number;
  /** Current interval in days. */
  interval: number;
  repetitions: number;
  lapses: number;
  /** Local ISO date (YYYY-MM-DD) the card is next due. */
  due: string;
  lastReviewed: string;
  lastQuality: Quality;
}

export interface ReviewLog {
  cardId: string;
  eraId: string;
  /** Full ISO timestamp. */
  at: string;
  quality: Quality;
}

export interface QuizLog {
  topicId: string;
  itemId: string;
  correct: boolean;
  at: string;
}

export interface Settings {
  /** How many never-seen cards a session may introduce. */
  newPerSession: number;
  /** Maximum cards in one session. */
  sessionSize: number;
  /** Daily reading goal for the ideas feed. */
  dailyIdeas: number;
}

/** One idea saved to the learner's stash. */
export interface StashEntry {
  insightId: string;
  collection: string;
  /** Full ISO timestamp. */
  savedAt: string;
}

/** An idea written by the learner and kept on this device. */
export interface OwnInsight {
  id: string;
  text: string;
  source?: string;
  topicId?: string;
  /** Full ISO timestamp. */
  createdAt: string;
}

/** A reading finished from the story-of-the-day page. */
export interface StoryRead {
  storyId: string;
  /** Local ISO date the story was completed. */
  date: string;
  at: string;
}

/** One completed run through a branching dilemma. */
export interface DilemmaResult {
  id: string;
  dilemmaId: string;
  /** Local ISO date. */
  date: string;
  at: string;
  /** Choice ids in the order they were picked. */
  path: string[];
  /** Total value scores for this run. */
  profile: Record<string, number>;
}

/** One completed practice exam. */
export interface ExamAttempt {
  id: string;
  /** Full ISO timestamp. */
  at: string;
  /** Local ISO date. */
  date: string;
  /** Era id, or "all". */
  scope: string;
  total: number;
  answered: number;
  correct: number;
  durationSec: number;
  /** topicId → { correct, total } */
  byTopic: Record<string, { correct: number; total: number }>;
  wrongItemIds: string[];
}

export interface PersistedState {
  version: 1;
  progress: Record<string, CardProgress>;
  reviews: ReviewLog[];
  quizLog: QuizLog[];
  /** Local date (YYYY-MM-DD) → number of graded items that day. */
  days: Record<string, number>;
  settings: Settings;
  /** insightId → stash entry. */
  stash: Record<string, StashEntry>;
  /** insightId → local ISO date dismissed ("not for me"). */
  dismissed: Record<string, string>;
  /** Local ISO date → insight ids read that day (goal tracking). */
  ideasRead: Record<string, string[]>;
  ownInsights: OwnInsight[];
  /** storyId (reading id) → completion record. */
  storiesRead: Record<string, StoryRead>;
  /** Dilemma completions, newest last. */
  dilemmas: DilemmaResult[];
  /** Practice exam attempts, newest last. */
  exams: ExamAttempt[];
}

/* -------------------------------------------------------------- view models */

export interface CardRef {
  card: Flashcard;
  eraId: string;
  eraTitle: string;
  topicId: string;
  topicTitle: string;
}

export interface ReadingRef {
  reading: Reading;
  eraId: string;
  eraTitle: string;
  topicId: string;
  topicTitle: string;
  topicSummary: string;
}

export interface QuizRef {
  item: QuizItem;
  eraId: string;
  eraTitle: string;
  topicId: string;
  topicTitle: string;
}

/** A feed idea, whether it comes from content files or was written by the learner. */
export interface InsightRef {
  id: string;
  text: string;
  detail?: string;
  source?: string;
  eraId: string | null;
  eraTitle: string | null;
  topicId: string | null;
  topicTitle: string | null;
  own: boolean;
  createdAt?: string;
}

export interface ContentIssue {
  level: 'error' | 'warning';
  file: string;
  message: string;
}
