/**
 * Runtime validation for content files. Content is data, not code: anything
 * malformed is reported in `issues` and skipped instead of crashing the app.
 */

import type {
  ContentIssue,
  Dilemma,
  DilemmaChoice,
  DilemmaScene,
  DilemmaValue,
  Era,
  EraPeriod,
  Flashcard,
  Insight,
  QuizItem,
  Reading,
  SourceNote,
  SourceKind,
  TimelineEvent,
  Topic,
} from '../types';

const PERIODS: EraPeriod[] = ['ancient', 'medieval', 'modern', 'regional'];
const SOURCE_KINDS: SourceKind[] = ['public-domain', 'open-license', 'reference', 'own-notes'];

type Dict = Record<string, unknown>;

const isDict = (value: unknown): value is Dict =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const isNonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

function parseSources(raw: unknown, file: string, where: string, issues: ContentIssue[]): SourceNote[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    issues.push({ level: 'warning', file, message: `${where}: "sources" should be an array — ignored.` });
    return undefined;
  }
  const out: SourceNote[] = [];
  raw.forEach((entry, index) => {
    if (!isDict(entry) || !isNonEmpty(entry.label)) {
      issues.push({ level: 'warning', file, message: `${where}: sources[${index}] needs a label — skipped.` });
      return;
    }
    const kind = SOURCE_KINDS.includes(entry.kind as SourceKind) ? (entry.kind as SourceKind) : 'reference';
    const url = typeof entry.url === 'string' && /^https?:\/\//i.test(entry.url) ? entry.url : undefined;
    out.push({
      label: entry.label.trim(),
      kind,
      ...(url ? { url } : {}),
      ...(isNonEmpty(entry.note) ? { note: entry.note.trim() } : {}),
    });
  });
  return out.length ? out : undefined;
}

function parseReading(raw: unknown, file: string, where: string, issues: ContentIssue[]): Reading | null {
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: reading must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.title) || !isNonEmpty(raw.body)) {
    issues.push({ level: 'error', file, message: `${where}: reading needs id, title and body — skipped.` });
    return null;
  }
  return {
    id: raw.id.trim(),
    title: raw.title.trim(),
    body: raw.body.trim(),
    sources: parseSources(raw.sources, file, `${where} (${raw.id})`, issues),
  };
}

function parseCard(raw: unknown, file: string, where: string, issues: ContentIssue[]): Flashcard | null {
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: card must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.prompt) || !isNonEmpty(raw.answer)) {
    issues.push({ level: 'error', file, message: `${where}: card needs id, prompt and answer — skipped.` });
    return null;
  }
  return {
    id: raw.id.trim(),
    prompt: raw.prompt.trim(),
    answer: raw.answer.trim(),
    ...(isNonEmpty(raw.detail) ? { detail: raw.detail.trim() } : {}),
    sources: parseSources(raw.sources, file, `${where} (${raw.id})`, issues),
  };
}

function parseQuiz(raw: unknown, file: string, where: string, issues: ContentIssue[]): QuizItem | null {
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: quiz item must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.prompt)) {
    issues.push({ level: 'error', file, message: `${where}: quiz item needs id and prompt — skipped.` });
    return null;
  }
  const base = {
    id: raw.id.trim(),
    prompt: raw.prompt.trim(),
    ...(isNonEmpty(raw.explanation) ? { explanation: raw.explanation.trim() } : {}),
    ...(isNonEmpty(raw.cardId) ? { cardId: raw.cardId.trim() } : {}),
    sources: parseSources(raw.sources, file, `${where} (${raw.id})`, issues),
  };

  if (raw.type === 'mcq') {
    const options = Array.isArray(raw.options) ? raw.options.map(str).filter(Boolean) : [];
    const answerIndex = typeof raw.answerIndex === 'number' ? Math.round(raw.answerIndex) : -1;
    if (options.length < 2 || answerIndex < 0 || answerIndex >= options.length) {
      issues.push({
        level: 'error',
        file,
        message: `${where} (${raw.id}): MCQ needs at least 2 options and an answerIndex inside range — skipped.`,
      });
      return null;
    }
    return { ...base, type: 'mcq', options, answerIndex };
  }

  if (raw.type === 'short') {
    const acceptedAnswers = Array.isArray(raw.acceptedAnswers) ? raw.acceptedAnswers.map(str).filter(Boolean) : [];
    if (acceptedAnswers.length === 0) {
      issues.push({
        level: 'error',
        file,
        message: `${where} (${raw.id}): short-answer item needs acceptedAnswers — skipped.`,
      });
      return null;
    }
    return { ...base, type: 'short', acceptedAnswers };
  }

  issues.push({ level: 'error', file, message: `${where} (${raw.id}): unknown quiz type — skipped.` });
  return null;
}

function parseTopic(raw: unknown, file: string, index: number, issues: ContentIssue[]): Topic | null {
  const where = `topics[${index}]`;
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: topic must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.title) || !isNonEmpty(raw.summary)) {
    issues.push({ level: 'error', file, message: `${where}: topic needs id, title and summary — skipped.` });
    return null;
  }
  const topicWhere = `topic "${raw.id}"`;

  const readings = (Array.isArray(raw.readings) ? raw.readings : [])
    .map((item, i) => parseReading(item, file, `${topicWhere} readings[${i}]`, issues))
    .filter((item): item is Reading => item !== null);

  const cards = (Array.isArray(raw.cards) ? raw.cards : [])
    .map((item, i) => parseCard(item, file, `${topicWhere} cards[${i}]`, issues))
    .filter((item): item is Flashcard => item !== null);

  const quizzes = (Array.isArray(raw.quizzes) ? raw.quizzes : [])
    .map((item, i) => parseQuiz(item, file, `${topicWhere} quizzes[${i}]`, issues))
    .filter((item): item is QuizItem => item !== null);

  const tags = Array.isArray(raw.tags) ? raw.tags.map(str).filter(Boolean) : undefined;

  return {
    id: raw.id.trim(),
    title: raw.title.trim(),
    summary: raw.summary.trim(),
    ...(tags?.length ? { tags } : {}),
    readings,
    cards,
    ...(quizzes.length ? { quizzes } : {}),
  };
}

function parseInsight(raw: unknown, file: string, index: number, issues: ContentIssue[]): Insight | null {
  const where = `insights[${index}]`;
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: insight must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.topicId) || !isNonEmpty(raw.text)) {
    issues.push({ level: 'error', file, message: `${where}: insight needs id, topicId and text — skipped.` });
    return null;
  }
  return {
    id: raw.id.trim(),
    topicId: raw.topicId.trim(),
    text: raw.text.trim(),
    ...(isNonEmpty(raw.detail) ? { detail: raw.detail.trim() } : {}),
    ...(isNonEmpty(raw.source) ? { source: raw.source.trim() } : {}),
  };
}

function parseEvent(raw: unknown, file: string, index: number, issues: ContentIssue[]): TimelineEvent | null {
  const where = `events[${index}]`;
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: `${where}: event must be an object — skipped.` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.title) || !isNonEmpty(raw.summary) || typeof raw.year !== 'number' || !Number.isFinite(raw.year)) {
    issues.push({ level: 'error', file, message: `${where}: event needs id, title, numeric year and summary — skipped.` });
    return null;
  }
  return {
    id: raw.id.trim(),
    title: raw.title.trim(),
    year: Math.round(raw.year),
    ...(isNonEmpty(raw.dateLabel) ? { dateLabel: raw.dateLabel.trim() } : {}),
    summary: raw.summary.trim(),
    causes: Array.isArray(raw.causes) ? raw.causes.map(str).filter(Boolean) : [],
    certainty: raw.certainty === 'debated' ? 'debated' : 'widely-accepted',
    sources: parseSources(raw.sources, file, `${where} (${raw.id})`, issues),
  };
}

export function validateEra(raw: unknown, file: string, issues: ContentIssue[]): Era | null {
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: 'Era file must contain a JSON object.' });
    return null;
  }
  if (raw.schemaVersion !== 1) {
    issues.push({ level: 'error', file, message: `Unsupported schemaVersion: ${String(raw.schemaVersion)} (expected 1).` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.title) || !isNonEmpty(raw.summary)) {
    issues.push({ level: 'error', file, message: 'Era needs id, title and summary.' });
    return null;
  }
  const range = isDict(raw.range) ? raw.range : null;
  if (!range || typeof range.start !== 'number' || typeof range.end !== 'number' || range.start > range.end) {
    issues.push({ level: 'error', file, message: 'Era "range" needs numeric start <= end.' });
    return null;
  }
  const period = PERIODS.includes(raw.period as EraPeriod) ? (raw.period as EraPeriod) : 'regional';
  if (raw.period !== period) {
    issues.push({ level: 'warning', file, message: `Unknown period "${String(raw.period)}" — treated as "regional".` });
  }

  const topics = (Array.isArray(raw.topics) ? raw.topics : [])
    .map((item, index) => parseTopic(item, file, index, issues))
    .filter((item): item is Topic => item !== null);

  const events = (Array.isArray(raw.events) ? raw.events : [])
    .map((item, index) => parseEvent(item, file, index, issues))
    .filter((item): item is TimelineEvent => item !== null);

  // De-duplicate ids inside the era.
  const seen = new Set<string>();
  const unique = <T extends { id: string }>(items: T[], kind: string): T[] =>
    items.filter((item) => {
      if (seen.has(`${kind}:${item.id}`)) {
        issues.push({ level: 'warning', file, message: `Duplicate ${kind} id "${item.id}" — skipped.` });
        return false;
      }
      seen.add(`${kind}:${item.id}`);
      return true;
    });

  const cleanTopics = unique(topics, 'topic').map((topic) => ({
    ...topic,
    readings: unique(topic.readings, 'reading'),
    cards: unique(topic.cards, 'card'),
    quizzes: topic.quizzes ? unique(topic.quizzes, 'quiz') : undefined,
  }));

  const topicIds = new Set(cleanTopics.map((topic) => topic.id));
  const cleanInsights = unique(
    (Array.isArray(raw.insights) ? raw.insights : [])
      .map((item, index) => parseInsight(item, file, index, issues))
      .filter((item): item is Insight => item !== null),
    'insight',
  ).filter((insight) => {
    if (!topicIds.has(insight.topicId)) {
      issues.push({
        level: 'warning',
        file,
        message: `Insight "${insight.id}" points at unknown topic "${insight.topicId}" — skipped.`,
      });
      return false;
    }
    return true;
  });

  const cleanEvents = unique(events, 'event');
  const eventIds = new Set(cleanEvents.map((event) => event.id));
  for (const event of cleanEvents) {
    event.causes = (event.causes ?? []).filter((causeId) => {
      if (causeId === event.id) {
        issues.push({ level: 'warning', file, message: `Event "${event.id}" lists itself as a cause — removed.` });
        return false;
      }
      if (!eventIds.has(causeId)) {
        issues.push({ level: 'warning', file, message: `Event "${event.id}" cites unknown cause "${causeId}" — removed.` });
        return false;
      }
      return true;
    });
  }

  return {
    schemaVersion: 1,
    id: raw.id.trim(),
    title: raw.title.trim(),
    ...(isNonEmpty(raw.shortTitle) ? { shortTitle: raw.shortTitle.trim() } : {}),
    period,
    range: { start: Math.round(range.start), end: Math.round(range.end) },
    summary: raw.summary.trim(),
    topics: cleanTopics,
    events: cleanEvents,
    ...(cleanInsights.length ? { insights: cleanInsights } : {}),
  };
}

/* ----------------------------------------------------------------- dilemmas */

function parseValue(raw: unknown, file: string, index: number, issues: ContentIssue[]): DilemmaValue | null {
  if (!isDict(raw) || !isNonEmpty(raw.id) || !isNonEmpty(raw.label) || !isNonEmpty(raw.description)) {
    issues.push({
      level: 'error',
      file,
      message: `values[${index}]: value needs id, label and description — skipped.`,
    });
    return null;
  }
  return { id: raw.id.trim(), label: raw.label.trim(), description: raw.description.trim() };
}

function parseChoice(
  raw: unknown,
  file: string,
  where: string,
  valueIds: Set<string>,
  issues: ContentIssue[],
): DilemmaChoice | null {
  if (!isDict(raw) || !isNonEmpty(raw.id) || !isNonEmpty(raw.text)) {
    issues.push({ level: 'error', file, message: `${where}: choice needs id and text — skipped.` });
    return null;
  }
  const values: Record<string, number> = {};
  if (isDict(raw.values)) {
    for (const [key, score] of Object.entries(raw.values)) {
      if (!valueIds.has(key)) {
        issues.push({ level: 'warning', file, message: `${where} (${raw.id}): unknown value "${key}" ignored.` });
        continue;
      }
      if (typeof score === 'number' && Number.isFinite(score)) values[key] = Math.round(score);
    }
  }
  let next: string | null = null;
  if (isNonEmpty(raw.next)) next = raw.next.trim();
  else if (raw.next !== null && raw.next !== undefined) {
    issues.push({ level: 'warning', file, message: `${where} (${raw.id}): "next" must be a scene id or null — treated as an ending.` });
  }
  return {
    id: raw.id.trim(),
    text: raw.text.trim(),
    values,
    next,
    ...(isNonEmpty(raw.response) ? { response: raw.response.trim() } : {}),
  };
}

function parseScene(
  raw: unknown,
  file: string,
  index: number,
  valueIds: Set<string>,
  issues: ContentIssue[],
): DilemmaScene | null {
  const where = `scenes[${index}]`;
  if (!isDict(raw) || !isNonEmpty(raw.id) || !isNonEmpty(raw.situation)) {
    issues.push({ level: 'error', file, message: `${where}: scene needs id and situation — skipped.` });
    return null;
  }
  const choices = (Array.isArray(raw.choices) ? raw.choices : [])
    .map((item, i) => parseChoice(item, file, `scene "${raw.id}" choices[${i}]`, valueIds, issues))
    .filter((item): item is DilemmaChoice => item !== null);
  if (choices.length < 2) {
    issues.push({ level: 'error', file, message: `${where} (${raw.id}): scene needs at least 2 valid choices — skipped.` });
    return null;
  }
  return {
    id: raw.id.trim(),
    ...(isNonEmpty(raw.title) ? { title: raw.title.trim() } : {}),
    situation: raw.situation.trim(),
    choices,
  };
}

const MIN_SCENES = 2;

/**
 * Validate a branching dilemma file. A dilemma is a small directed graph of
 * scenes; every choice must lead to another existing scene or end the run,
 * and the run must be able to reach an ending (no closed loops without exit).
 */
export function validateDilemma(raw: unknown, file: string, issues: ContentIssue[]): Dilemma | null {
  if (!isDict(raw)) {
    issues.push({ level: 'error', file, message: 'Dilemma file must contain a JSON object.' });
    return null;
  }
  if (raw.schemaVersion !== 1) {
    issues.push({ level: 'error', file, message: `Unsupported schemaVersion: ${String(raw.schemaVersion)} (expected 1).` });
    return null;
  }
  if (!isNonEmpty(raw.id) || !isNonEmpty(raw.title) || !isNonEmpty(raw.subtitle) || !isNonEmpty(raw.setting)) {
    issues.push({ level: 'error', file, message: 'Dilemma needs id, title, subtitle and setting.' });
    return null;
  }
  const history = isDict(raw.history) ? raw.history : null;
  if (!history || !isNonEmpty(history.heading) || !isNonEmpty(history.body)) {
    issues.push({ level: 'error', file, message: 'Dilemma needs history.heading and history.body.' });
    return null;
  }

  const values = (Array.isArray(raw.values) ? raw.values : [])
    .map((item, index) => parseValue(item, file, index, issues))
    .filter((item): item is DilemmaValue => item !== null);
  if (values.length < 2) {
    issues.push({ level: 'error', file, message: 'Dilemma needs at least 2 values.' });
    return null;
  }
  const valueIds = new Set(values.map((value) => value.id));

  const seenSceneIds = new Set<string>();
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : [])
    .map((item, index) => parseScene(item, file, index, valueIds, issues))
    .filter((scene): scene is DilemmaScene => {
      if (!scene) return false;
      if (seenSceneIds.has(scene.id)) {
        issues.push({ level: 'warning', file, message: `Duplicate scene id "${scene.id}" — skipped.` });
        return false;
      }
      seenSceneIds.add(scene.id);
      return true;
    });

  if (scenes.length < MIN_SCENES) {
    issues.push({ level: 'error', file, message: `Dilemma needs at least ${MIN_SCENES} valid scenes.` });
    return null;
  }

  const start = isNonEmpty(raw.start) ? raw.start.trim() : '';
  if (!seenSceneIds.has(start)) {
    issues.push({ level: 'error', file, message: `Dilemma "start" must name an existing scene (got "${start}").` });
    return null;
  }

  // Remove dangling links and self-loops; such choices end the dilemma instead.
  let dangling = 0;
  for (const scene of scenes) {
    for (const choice of scene.choices) {
      if (choice.next !== null && (!seenSceneIds.has(choice.next) || choice.next === scene.id)) {
        dangling += 1;
        choice.next = null;
      }
    }
  }
  if (dangling > 0) {
    issues.push({
      level: 'warning',
      file,
      message: `${dangling} choice link${dangling === 1 ? '' : 's'} pointed at a missing scene or looped back — treated as endings.`,
    });
  }

  // Every scene must be able to reach an ending (otherwise the UI could loop forever).
  const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));
  const canFinish = new Map<string, boolean>();
  const reachesEnd = (id: string, visiting: Set<string>): boolean => {
    const cached = canFinish.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return false;
    const scene = sceneById.get(id);
    if (!scene) return true;
    visiting.add(id);
    const ok = scene.choices.some((choice) => choice.next === null || reachesEnd(choice.next, visiting));
    visiting.delete(id);
    canFinish.set(id, ok);
    return ok;
  };
  if (!reachesEnd(start, new Set())) {
    issues.push({ level: 'error', file, message: 'No path from "start" reaches an ending — dilemma skipped.' });
    return null;
  }

  const estimated = typeof raw.estimatedMinutes === 'number' && Number.isFinite(raw.estimatedMinutes)
    ? Math.min(30, Math.max(1, Math.round(raw.estimatedMinutes)))
    : 4;

  return {
    schemaVersion: 1,
    id: raw.id.trim(),
    title: raw.title.trim(),
    subtitle: raw.subtitle.trim(),
    eraLabel: isNonEmpty(raw.eraLabel) ? raw.eraLabel.trim() : 'History',
    ...(isNonEmpty(raw.eraId) ? { eraId: raw.eraId.trim() } : {}),
    estimatedMinutes: estimated,
    setting: raw.setting.trim(),
    start,
    values,
    scenes,
    history: {
      heading: history.heading.trim(),
      body: history.body.trim(),
      sources: parseSources(history.sources, file, `dilemma "${raw.id}" history`, issues),
    },
  };
}
