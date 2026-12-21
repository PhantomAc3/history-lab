import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  backupFileName,
  defaultState,
  exportPayload,
  loadState,
  mergeStates,
  parseImported,
  saveState,
  validateState,
  type StorageLike,
} from './storage';
import type { PersistedState } from '../types';

function memStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

function sampleState(): PersistedState {
  const state = defaultState();
  state.progress.c1 = {
    cardId: 'c1',
    ef: 2.5,
    interval: 6,
    repetitions: 2,
    lapses: 1,
    due: '2026-03-07',
    lastReviewed: '2026-03-01',
    lastQuality: 4,
  };
  state.days['2026-03-01'] = 3;
  state.reviews.push({ cardId: 'c1', eraId: 'era-a', at: '2026-03-01T10:00:00.000Z', quality: 4 });
  state.quizLog.push({ topicId: 't1', itemId: 'q1', correct: true, at: '2026-03-01T10:05:00.000Z' });
  state.stash.i1 = { insightId: 'i1', collection: 'Big ideas', savedAt: '2026-03-01T10:10:00.000Z' };
  state.dismissed.i2 = '2026-03-01';
  state.ideasRead['2026-03-01'] = ['i1'];
  state.ownInsights.push({
    id: 'own-1',
    text: 'My own idea',
    source: 'Lecture 2',
    topicId: 't1',
    createdAt: '2026-03-01T10:15:00.000Z',
  });
  state.storiesRead['story-1'] = {
    storyId: 'story-1',
    date: '2026-03-01',
    at: '2026-03-01T10:20:00.000Z',
  };
  state.dilemmas.push({
    id: 'dl-1',
    dilemmaId: 'flooded-granary',
    date: '2026-03-01',
    at: '2026-03-01T10:25:00.000Z',
    path: ['a', 'b'],
    profile: { order: 3 },
  });
  state.exams.push({
    id: 'ex-1',
    at: '2026-03-01T10:30:00.000Z',
    date: '2026-03-01',
    scope: 'all',
    total: 10,
    answered: 9,
    correct: 7,
    durationSec: 300,
    byTopic: { t1: { correct: 5, total: 6 } },
    wrongItemIds: ['q1', 'q2', 'q3'],
  });
  return state;
}

describe('save/load', () => {
  it('round-trips a state through storage', () => {
    const storage = memStorage();
    const state = sampleState();
    expect(saveState(state, storage)).toBe(true);
    expect(storage.data[STORAGE_KEY]).toBeTruthy();
    expect(loadState(storage)).toEqual(state);
  });

  it('returns defaults when storage is empty or unavailable', () => {
    expect(loadState(memStorage())).toEqual(defaultState());
    expect(loadState(null)).toEqual(defaultState());
  });

  it('does not throw when storage is full', () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    expect(saveState(defaultState(), storage)).toBe(false);
  });

  it('falls back to defaults on corrupted data', () => {
    const storage = memStorage({ [STORAGE_KEY]: '{not json' });
    expect(loadState(storage)).toEqual(defaultState());
  });

  it('defaults the new feature fields and the daily idea goal', () => {
    const state = defaultState();
    expect(state.settings.dailyIdeas).toBe(3);
    expect(state.stash).toEqual({});
    expect(state.dismissed).toEqual({});
    expect(state.ideasRead).toEqual({});
    expect(state.ownInsights).toEqual([]);
    expect(state.storiesRead).toEqual({});
    expect(state.dilemmas).toEqual([]);
    expect(state.exams).toEqual([]);
  });
});

describe('export/import', () => {
  it('wraps exports in a self-describing envelope', () => {
    const payload = JSON.parse(exportPayload(sampleState(), new Date('2026-03-01T12:00:00.000Z')));
    expect(payload.app).toBe('history-lab');
    expect(payload.exportedAt).toBe('2026-03-01T12:00:00.000Z');
    expect(payload.data.progress.c1.cardId).toBe('c1');
  });

  it('imports its own export', () => {
    const result = parseImported(exportPayload(sampleState()));
    expect(result.ok).toBe(true);
    expect(result.state?.progress.c1.interval).toBe(6);
    expect(result.warnings).toEqual([]);
  });

  it('rejects invalid JSON', () => {
    const result = parseImported('nope');
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/valid JSON/);
  });

  it('rejects unknown versions', () => {
    const result = parseImported(JSON.stringify({ version: 99, progress: {} }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Unsupported backup version/);
  });

  it('skips malformed progress entries but keeps the rest', () => {
    const result = validateState({
      version: 1,
      progress: {
        good: {
          cardId: 'good',
          ef: 2.5,
          interval: 2,
          repetitions: 1,
          lapses: 0,
          due: '2026-03-03',
          lastReviewed: '2026-03-01',
          lastQuality: 4,
        },
        bad: { cardId: 'bad' },
      },
    });
    expect(result.state?.progress.good).toBeDefined();
    expect(result.state?.progress.bad).toBeUndefined();
    expect(result.warnings.some((warning) => warning.includes('bad'))).toBe(true);
  });

  it('clamps out-of-range values', () => {
    const result = validateState({
      version: 1,
      progress: {
        c1: {
          cardId: 'c1',
          ef: -4,
          interval: -2,
          repetitions: -1,
          lapses: -5,
          due: '2026-03-03',
          lastReviewed: '2026-03-01',
          lastQuality: 12,
        },
      },
      settings: { newPerSession: 999, sessionSize: -10 },
      days: { '2026-03-01': -5, 'not-a-date': 4 },
    });
    const state = result.state!;
    expect(state.progress.c1.ef).toBeGreaterThanOrEqual(1.3);
    expect(state.progress.c1.interval).toBe(0);
    expect(state.progress.c1.repetitions).toBe(0);
    expect(state.progress.c1.lapses).toBe(0);
    expect(state.progress.c1.lastQuality).toBe(5);
    expect(state.settings.newPerSession).toBe(50);
    expect(state.settings.sessionSize).toBe(5);
    expect(state.days).toEqual({});
  });

  it('drops invalid day keys but keeps valid counts', () => {
    const result = validateState({ version: 1, days: { '2026-03-01': 2, 'nope': 3 } });
    expect(result.state?.days).toEqual({ '2026-03-01': 2 });
  });
});

describe('new sections and backward compatibility', () => {
  it('loads an older backup that has none of the new fields', () => {
    const result = validateState({
      version: 1,
      progress: {},
      reviews: [],
      quizLog: [],
      days: { '2026-03-01': 2 },
      settings: { newPerSession: 5, sessionSize: 20 },
    });
    expect(result.warnings).toEqual([]);
    const state = result.state!;
    expect(state.settings).toEqual({ newPerSession: 5, sessionSize: 20, dailyIdeas: 3 });
    expect(state.stash).toEqual({});
    expect(state.dismissed).toEqual({});
    expect(state.ideasRead).toEqual({});
    expect(state.ownInsights).toEqual([]);
    expect(state.storiesRead).toEqual({});
    expect(state.dilemmas).toEqual([]);
    expect(state.exams).toEqual([]);
  });

  it('clamps the daily idea goal to 1–20', () => {
    expect(validateState({ version: 1, settings: { dailyIdeas: 0 } }).state?.settings.dailyIdeas).toBe(1);
    expect(validateState({ version: 1, settings: { dailyIdeas: 99 } }).state?.settings.dailyIdeas).toBe(20);
    expect(validateState({ version: 1, settings: { dailyIdeas: 7 } }).state?.settings.dailyIdeas).toBe(7);
  });

  it('sanitises feed, story, dilemma and exam records defensively', () => {
    const result = validateState({
      version: 1,
      stash: {
        good: { savedAt: '2026-03-01T10:00:00.000Z', collection: '  Big   ideas ' },
        'no-meta': {},
        bad: 'nope',
        emptyKey: null,
      },
      dismissed: { i1: '2026-03-01', i2: 'not-a-date', i3: 42 },
      ideasRead: {
        '2026-03-01': ['a', 'a', 'b', 7, ''],
        'bad-date': ['a'],
        '2026-03-02': 'nope',
        '2026-03-03': [],
      },
      ownInsights: [
        { id: 'own-1', text: '  My   idea ', source: ' Lecture ', topicId: 't1', createdAt: '2026-03-01T10:00:00.000Z' },
        { id: 'own-1', text: 'Duplicate id' },
        { id: 'own-2', text: '   ' },
        { text: 'No id' },
        'nope',
      ],
      storiesRead: {
        s1: { date: '2026-03-01', at: '2026-03-01T10:00:00.000Z' },
        s2: { date: 'nope' },
        s3: 'bad',
        s4: { date: '2026-03-02' },
      },
      dilemmas: [
        { id: 'dl-1', dilemmaId: 'd1', date: '2026-03-01', path: ['c1', 5, 'c2'], profile: { v1: 3, v2: 'x', v3: 1.6 } },
        { id: 'dl-2', dilemmaId: 'd1', date: 'bad' },
        { id: '', dilemmaId: 'd1', date: '2026-03-01' },
        'nope',
      ],
      exams: [
        {
          id: 'ex-1',
          date: '2026-03-01',
          total: 10,
          correct: 12,
          answered: 20,
          durationSec: -5,
          wrongItemIds: ['q1', 3],
          byTopic: { t1: { correct: 9, total: 4 }, t2: 'nope' },
        },
        { id: 'ex-2', total: 5 },
        { id: 'ex-3', date: '2026-03-01', total: 5, correct: 3, answered: 1 },
      ],
    });

    const state = result.state!;
    expect(Object.keys(state.stash)).toEqual(['good', 'no-meta']);
    expect(state.stash.good.collection).toBe('Big ideas');
    expect(state.stash['no-meta']).toEqual({
      insightId: 'no-meta',
      collection: 'General',
      savedAt: new Date(0).toISOString(),
    });

    expect(state.dismissed).toEqual({ i1: '2026-03-01' });
    expect(state.ideasRead).toEqual({ '2026-03-01': ['a', 'b'] });

    expect(state.ownInsights).toEqual([
      {
        id: 'own-1',
        text: 'My idea',
        source: 'Lecture',
        topicId: 't1',
        createdAt: '2026-03-01T10:00:00.000Z',
      },
    ]);

    expect(Object.keys(state.storiesRead)).toEqual(['s1', 's4']);
    expect(state.storiesRead.s4.at).toBe('2026-03-02T00:00:00.000Z');

    expect(state.dilemmas).toHaveLength(1);
    expect(state.dilemmas[0]).toMatchObject({
      id: 'dl-1',
      dilemmaId: 'd1',
      date: '2026-03-01',
      path: ['c1', 'c2'],
      profile: { v1: 3, v3: 2 },
    });
    expect(state.dilemmas[0].at).toBe('2026-03-01T00:00:00.000Z');

    expect(state.exams.map((exam) => exam.id)).toEqual(['ex-1', 'ex-3']);
    expect(state.exams[0]).toMatchObject({
      scope: 'all',
      total: 10,
      correct: 10,
      answered: 10,
      durationSec: 0,
      wrongItemIds: ['q1'],
      byTopic: { t1: { correct: 4, total: 4 } },
      at: '2026-03-01T00:00:00.000Z',
    });
    expect(state.exams[1]).toMatchObject({ total: 5, correct: 3, answered: 1 });
  });

  it('warns and ignores a stash that is not an object', () => {
    const result = validateState({ version: 1, stash: ['i1'] });
    expect(result.state?.stash).toEqual({});
    expect(result.warnings.some((warning) => warning.includes('stash'))).toBe(true);
  });
});

describe('mergeStates', () => {
  it('keeps the more recently reviewed copy of a card', () => {
    const mine = defaultState();
    mine.progress.c1 = {
      cardId: 'c1',
      ef: 2.5,
      interval: 1,
      repetitions: 1,
      lapses: 0,
      due: '2026-03-02',
      lastReviewed: '2026-03-01',
      lastQuality: 4,
    };
    const theirs = defaultState();
    theirs.progress.c1 = { ...mine.progress.c1, interval: 15, lastReviewed: '2026-03-05' };

    const merged = mergeStates(mine, theirs);
    expect(merged.progress.c1.interval).toBe(15);
  });

  it('unions logs, de-duplicates and takes the larger day count', () => {
    const mine = defaultState();
    mine.reviews.push({ cardId: 'c1', eraId: 'e', at: '2026-03-01T10:00:00.000Z', quality: 4 });
    mine.days['2026-03-01'] = 2;

    const theirs = defaultState();
    theirs.reviews.push({ cardId: 'c1', eraId: 'e', at: '2026-03-01T10:00:00.000Z', quality: 4 });
    theirs.reviews.push({ cardId: 'c2', eraId: 'e', at: '2026-03-02T10:00:00.000Z', quality: 5 });
    theirs.days['2026-03-01'] = 5;

    const merged = mergeStates(mine, theirs);
    expect(merged.reviews).toHaveLength(2);
    expect(merged.days['2026-03-01']).toBe(5);
  });

  it('merges stash, dismissed ideas, read days, own ideas, stories, dilemmas and exams', () => {
    const mine = defaultState();
    mine.stash.i1 = { insightId: 'i1', collection: 'Mine', savedAt: '2026-03-01T10:00:00.000Z' };
    mine.stash.i2 = { insightId: 'i2', collection: 'Mine', savedAt: '2026-03-05T10:00:00.000Z' };
    mine.dismissed.i9 = '2026-03-05';
    mine.ideasRead['2026-03-01'] = ['a', 'b'];
    mine.ownInsights.push(
      { id: 'own-1', text: 'First', createdAt: '2026-03-01T10:00:00.000Z' },
      { id: 'own-2', text: 'Second', createdAt: '2026-03-02T10:00:00.000Z' },
    );
    mine.storiesRead.s1 = { storyId: 's1', date: '2026-03-02', at: '2026-03-02T10:00:00.000Z' };
    mine.dilemmas.push({
      id: 'dl-1',
      dilemmaId: 'd1',
      date: '2026-03-01',
      at: '2026-03-01T10:00:00.000Z',
      path: ['a'],
      profile: { v1: 1 },
    });
    mine.exams.push({
      id: 'ex-1',
      at: '2026-03-01T11:00:00.000Z',
      date: '2026-03-01',
      scope: 'all',
      total: 10,
      answered: 10,
      correct: 6,
      durationSec: 200,
      byTopic: {},
      wrongItemIds: [],
    });

    const theirs = defaultState();
    theirs.settings.dailyIdeas = 7;
    theirs.stash.i1 = { insightId: 'i1', collection: 'Theirs', savedAt: '2026-03-03T10:00:00.000Z' };
    theirs.stash.i2 = { insightId: 'i2', collection: 'Theirs', savedAt: '2026-03-04T10:00:00.000Z' };
    theirs.stash.i3 = { insightId: 'i3', collection: 'Theirs', savedAt: '2026-03-01T10:00:00.000Z' };
    theirs.dismissed.i9 = '2026-03-01';
    theirs.ideasRead['2026-03-01'] = ['b', 'c'];
    theirs.ideasRead['2026-03-02'] = ['a'];
    theirs.ownInsights.push(
      { id: 'own-1', text: 'First duplicate', createdAt: '2026-03-01T10:00:00.000Z' },
      { id: 'own-3', text: 'Third', createdAt: '2026-03-03T10:00:00.000Z' },
    );
    theirs.storiesRead.s1 = { storyId: 's1', date: '2026-03-01', at: '2026-03-01T10:00:00.000Z' };
    theirs.storiesRead.s2 = { storyId: 's2', date: '2026-03-04', at: '2026-03-04T10:00:00.000Z' };
    theirs.dilemmas.push(
      { id: 'dl-1', dilemmaId: 'd1', date: '2026-03-01', at: '2026-03-01T10:00:00.000Z', path: ['a'], profile: { v1: 1 } },
      { id: 'dl-2', dilemmaId: 'd2', date: '2026-03-05', at: '2026-03-05T10:00:00.000Z', path: ['b'], profile: { v2: 2 } },
    );
    theirs.exams.push(
      {
        id: 'ex-1',
        at: '2026-03-01T11:00:00.000Z',
        date: '2026-03-01',
        scope: 'all',
        total: 10,
        answered: 10,
        correct: 6,
        durationSec: 200,
        byTopic: {},
        wrongItemIds: [],
      },
      {
        id: 'ex-2',
        at: '2026-03-06T11:00:00.000Z',
        date: '2026-03-06',
        scope: 'all',
        total: 10,
        answered: 10,
        correct: 9,
        durationSec: 150,
        byTopic: {},
        wrongItemIds: [],
      },
    );

    const merged = mergeStates(mine, theirs);

    // Stash: the more recent save wins; new ideas are added.
    expect(merged.stash.i1.collection).toBe('Theirs');
    expect(merged.stash.i2.collection).toBe('Mine');
    expect(merged.stash.i3.collection).toBe('Theirs');

    // Dismissed: the earlier date wins so a later backup cannot resurrect an idea.
    expect(merged.dismissed.i9).toBe('2026-03-01');

    // Read days: union per day.
    expect(merged.ideasRead['2026-03-01']).toEqual(['a', 'b', 'c']);
    expect(merged.ideasRead['2026-03-02']).toEqual(['a']);

    // Own ideas: deduplicated by id, ordered by creation time.
    expect(merged.ownInsights.map((item) => item.id)).toEqual(['own-1', 'own-2', 'own-3']);

    // Stories: the first completion date wins.
    expect(merged.storiesRead.s1.date).toBe('2026-03-01');
    expect(merged.storiesRead.s2.date).toBe('2026-03-04');

    // Dilemmas and exams: deduplicated by id and ordered by time.
    expect(merged.dilemmas.map((item) => item.id)).toEqual(['dl-1', 'dl-2']);
    expect(merged.exams.map((item) => item.id)).toEqual(['ex-1', 'ex-2']);

    // Settings: the incoming backup wins.
    expect(merged.settings.dailyIdeas).toBe(7);

    // The inputs are not mutated.
    expect(mine.stash.i1.collection).toBe('Mine');
    expect(mine.ideasRead['2026-03-01']).toEqual(['a', 'b']);
  });
});

describe('backupFileName', () => {
  it('uses the local date', () => {
    expect(backupFileName(new Date(2026, 2, 1))).toBe('history-lab-backup-2026-03-01.json');
  });
});
