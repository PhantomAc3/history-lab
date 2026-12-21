/**
 * Content loader.
 *
 * Drop era decks into  content/eras/*.json  and optional Markdown notes into
 * content/notes/*.md  — Vite picks them up at build time (no server needed).
 * Everything is validated in dev *and* production; problems show up on the
 * Data page instead of breaking the UI.
 */

import { parseFrontmatter } from '../lib/markdown';
import { validateDilemma, validateEra } from './validate';
import type {
  CardRef,
  ContentIssue,
  Dilemma,
  Era,
  InsightRef,
  QuizRef,
  Reading,
  ReadingRef,
  Topic,
} from '../types';

const eraModules = import.meta.glob('/content/eras/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const noteModules = import.meta.glob('/content/notes/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const dilemmaModules = import.meta.glob('/content/dilemmas/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

export const issues: ContentIssue[] = [];

const fileName = (path: string) => path.split('/').pop() ?? path;

const humanize = (slug: string) =>
  slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

function loadEras(): Era[] {
  const eras: Era[] = [];
  const seenEraIds = new Set<string>();

  for (const path of Object.keys(eraModules).sort()) {
    const file = fileName(path);
    const era = validateEra(eraModules[path], file, issues);
    if (!era) continue;
    if (seenEraIds.has(era.id)) {
      issues.push({ level: 'error', file, message: `Duplicate era id "${era.id}" — file skipped.` });
      continue;
    }
    seenEraIds.add(era.id);
    eras.push(era);
  }

  return eras;
}

function applyNotes(eras: Era[]): void {
  for (const path of Object.keys(noteModules).sort()) {
    const file = fileName(path);
    const raw = noteModules[path];
    const { data, body } = parseFrontmatter(raw);
    if (!body) {
      issues.push({ level: 'warning', file, message: 'Note is empty — skipped.' });
      continue;
    }
    const eraId = data.era;
    if (!eraId) {
      issues.push({ level: 'error', file, message: 'Note needs "era: <era-id>" in its frontmatter — skipped.' });
      continue;
    }
    const era = eras.find((item) => item.id === eraId);
    if (!era) {
      issues.push({ level: 'error', file, message: `Note refers to unknown era "${eraId}" — skipped.` });
      continue;
    }

    const topicId = data.topic || 'notes';
    let topic: Topic | undefined = era.topics.find((item) => item.id === topicId);
    if (!topic) {
      topic = {
        id: topicId,
        title: data.topicTitle || humanize(topicId),
        summary: 'Extra material added from Markdown notes.',
        tags: ['notes'],
        readings: [],
        cards: [],
      };
      era.topics.push(topic);
    }

    const reading: Reading = {
      id: `note-${fileName(path).replace(/\.md$/i, '')}`,
      title: data.title || humanize(fileName(path).replace(/\.md$/i, '')),
      body,
      sources: data.source
        ? [
            {
              label: data.source,
              kind: data.sourceKind === 'public-domain' || data.sourceKind === 'open-license' ? data.sourceKind : 'own-notes',
              ...(data.sourceUrl && /^https?:\/\//i.test(data.sourceUrl) ? { url: data.sourceUrl } : {}),
            },
          ]
        : [{ label: 'My study notes', kind: 'own-notes' }],
    };
    topic.readings.push(reading);
  }
}

function loadDilemmas(eras: Era[]): Dilemma[] {
  const out: Dilemma[] = [];
  const seen = new Set<string>();
  const eraIds = new Set(eras.map((era) => era.id));

  for (const path of Object.keys(dilemmaModules).sort()) {
    const file = fileName(path);
    const dilemma = validateDilemma(dilemmaModules[path], file, issues);
    if (!dilemma) continue;
    if (seen.has(dilemma.id)) {
      issues.push({ level: 'error', file, message: `Duplicate dilemma id "${dilemma.id}" — file skipped.` });
      continue;
    }
    if (dilemma.eraId && !eraIds.has(dilemma.eraId)) {
      issues.push({
        level: 'warning',
        file,
        message: `Dilemma "${dilemma.id}" refers to unknown era "${dilemma.eraId}" — the link is ignored.`,
      });
      delete dilemma.eraId;
    }
    seen.add(dilemma.id);
    out.push(dilemma);
  }
  return out;
}

function loadContent(): Era[] {
  const eras = loadEras();
  applyNotes(eras);

  // Global uniqueness checks for ids the UI looks up directly.
  const global = new Map<string, string>();
  const register = (id: string, eraId: string) => {
    const existing = global.get(id);
    if (existing) {
      issues.push({
        level: 'error',
        file: `${eraId}.json`,
        message: `ID "${id}" is used in "${existing}" and "${eraId}" — progress would collide. Rename one.`,
      });
    } else {
      global.set(id, eraId);
    }
  };
  for (const era of eras) {
    for (const topic of era.topics) {
      for (const item of [...topic.cards, ...(topic.quizzes ?? [])]) {
        register(item.id, era.id);
      }
      for (const quiz of topic.quizzes ?? []) {
        if (quiz.cardId && !topic.cards.some((card) => card.id === quiz.cardId)) {
          issues.push({
            level: 'warning',
            file: `${era.id}.json`,
            message: `Quiz "${quiz.id}" links to unknown card "${quiz.cardId}" — answers won't affect scheduling.`,
          });
          quiz.cardId = undefined;
        }
      }
    }
    for (const insight of era.insights ?? []) {
      register(insight.id, era.id);
    }
  }

  return eras;
}

export const eras: Era[] = loadContent();

/** Stable order: oldest era first. */
eras.sort((a, b) => a.range.start - b.range.start);

export const dilemmas: Dilemma[] = loadDilemmas(eras);

export const cardRefs: CardRef[] = eras.flatMap((era) =>
  era.topics.flatMap((topic) =>
    topic.cards.map((card) => ({
      card,
      eraId: era.id,
      eraTitle: era.title,
      topicId: topic.id,
      topicTitle: topic.title,
    })),
  ),
);

/** Every reading across all eras, in library order (used by the story-of-the-day archive). */
export const readingRefs: ReadingRef[] = eras.flatMap((era) =>
  era.topics.flatMap((topic) =>
    topic.readings.map((reading) => ({
      reading,
      eraId: era.id,
      eraTitle: era.title,
      topicId: topic.id,
      topicTitle: topic.title,
      topicSummary: topic.summary,
    })),
  ),
);

export const readingIndex: Map<string, ReadingRef> = new Map(
  readingRefs.map((ref) => [ref.reading.id, ref]),
);

/** Every quiz item in library order (used by practice exams). */
export const quizRefs: QuizRef[] = eras.flatMap((era) =>
  era.topics.flatMap((topic) =>
    (topic.quizzes ?? []).map((item) => ({
      item,
      eraId: era.id,
      eraTitle: era.title,
      topicId: topic.id,
      topicTitle: topic.title,
    })),
  ),
);

/** Built-in feed ideas from era files, in library order. */
export const insightRefs: InsightRef[] = eras.flatMap((era) => {
  const topicTitle = (topicId: string) =>
    era.topics.find((topic) => topic.id === topicId)?.title ?? topicId;
  return (era.insights ?? []).map((insight) => ({
    id: insight.id,
    text: insight.text,
    detail: insight.detail,
    source: insight.source,
    eraId: era.id,
    eraTitle: era.title,
    topicId: insight.topicId,
    topicTitle: topicTitle(insight.topicId),
    own: false,
  }));
});

export const cardIndex: Map<string, CardRef> = new Map(cardRefs.map((ref) => [ref.card.id, ref]));

export const allEvents = eras.flatMap((era) => era.events.map((event) => ({ event, era })));

export function findEra(eraId: string | undefined | null): Era | undefined {
  return eras.find((era) => era.id === eraId);
}

export function findTopic(topicId: string | undefined | null): { era: Era; topic: Topic } | undefined {
  for (const era of eras) {
    const topic = era.topics.find((item) => item.id === topicId);
    if (topic) return { era, topic };
  }
  return undefined;
}

/** Reverse cause → effect index for one era. */
export function effectIndex(era: Era): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const event of era.events) {
    for (const causeId of event.causes ?? []) {
      const list = map.get(causeId) ?? [];
      list.push(event.id);
      map.set(causeId, list);
    }
  }
  return map;
}
