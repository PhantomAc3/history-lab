import { describe, expect, it } from 'vitest';
import {
  activitySeries,
  computeLongestStreak,
  computeStreak,
  eraStats,
  missedConcepts,
  overallStats,
} from './stats';
import type { CardProgress, CardRef, Era } from '../types';

const TODAY = '2026-03-01';

function card(id: string) {
  return { id, prompt: `Prompt ${id}`, answer: `Answer ${id}` };
}

function ref(id: string, eraId = 'era-a', topicId = 'topic-1'): CardRef {
  return { card: card(id), eraId, eraTitle: eraId, topicId, topicTitle: topicId };
}

function progress(id: string, overrides: Partial<CardProgress> = {}): CardProgress {
  return {
    cardId: id,
    ef: 2.5,
    interval: 6,
    repetitions: 2,
    lapses: 0,
    due: '2026-03-10',
    lastReviewed: '2026-02-23',
    lastQuality: 4,
    ...overrides,
  };
}

const era: Era = {
  schemaVersion: 1,
  id: 'era-a',
  title: 'Era A',
  period: 'ancient',
  range: { start: -3000, end: -1000 },
  summary: 'Test era',
  topics: [
    {
      id: 'topic-1',
      title: 'Topic 1',
      summary: 'Test topic',
      readings: [],
      cards: [card('a'), card('b'), card('c')],
    },
  ],
  events: [],
};

describe('computeStreak', () => {
  it('counts consecutive days ending today', () => {
    const days = { '2026-02-27': 2, '2026-02-28': 1, '2026-03-01': 4 };
    expect(computeStreak(days, TODAY)).toBe(3);
  });

  it('still counts a streak when today has no activity yet', () => {
    const days = { '2026-02-27': 1, '2026-02-28': 1 };
    expect(computeStreak(days, TODAY)).toBe(2);
  });

  it('returns zero after a missed day', () => {
    const days = { '2026-02-26': 1, '2026-02-27': 1 };
    expect(computeStreak(days, TODAY)).toBe(0);
  });

  it('ignores zero-count days', () => {
    const days = { '2026-02-28': 0, '2026-03-01': 1 };
    expect(computeStreak(days, TODAY)).toBe(1);
  });
});

describe('computeLongestStreak', () => {
  it('finds the longest run in history', () => {
    const days = {
      '2026-01-01': 1,
      '2026-01-02': 1,
      '2026-01-03': 1,
      '2026-01-10': 1,
      '2026-01-11': 1,
    };
    expect(computeLongestStreak(days)).toBe(3);
  });

  it('returns zero with no activity', () => {
    expect(computeLongestStreak({})).toBe(0);
  });
});

describe('eraStats', () => {
  it('computes completion, due and missed counts', () => {
    const progressMap = {
      a: progress('a', { due: TODAY, interval: 1, repetitions: 1 }),
      b: progress('b', { due: '2026-04-01', interval: 30, repetitions: 4 }),
      c: progress('c', { due: TODAY, lastQuality: 1, lapses: 2 }),
    };
    const stats = eraStats(era, progressMap, TODAY);
    expect(stats.total).toBe(3);
    expect(stats.studied).toBe(3);
    expect(stats.mastered).toBe(1);
    expect(stats.due).toBe(2);
    expect(stats.missed).toBe(1);
    expect(stats.percent).toBe(100);
  });

  it('handles empty eras without dividing by zero', () => {
    const empty: Era = { ...era, topics: [{ ...era.topics[0], cards: [] }] };
    expect(eraStats(empty, {}, TODAY).percent).toBe(0);
  });
});

describe('missedConcepts', () => {
  it('orders by severity and skips healthy cards', () => {
    const refs = [ref('a'), ref('b'), ref('c')];
    const progressMap = {
      a: progress('a', { lapses: 1, lastQuality: 1 }),
      b: progress('b', { lapses: 2, lastQuality: 2 }),
      c: progress('c', { lapses: 0, lastQuality: 4 }),
    };
    const missed = missedConcepts(refs, progressMap);
    expect(missed.map((item) => item.ref.card.id)).toEqual(['b', 'a']);
  });
});

describe('activitySeries', () => {
  it('returns a fixed-length window ending today', () => {
    const series = activitySeries({ [TODAY]: 3 }, TODAY, 7);
    expect(series).toHaveLength(7);
    expect(series[6]).toEqual({ date: TODAY, count: 3 });
    expect(series[0].date).toBe('2026-02-23');
  });
});

describe('overallStats', () => {
  it('summarises reviews, accuracy and mastery', () => {
    const refs = [ref('a'), ref('b')];
    const progressMap = { a: progress('a', { interval: 40, due: '2026-05-01' }) };
    const days = { '2026-02-28': 2, '2026-03-01': 3 };
    const stats = overallStats(refs, progressMap, days, [
      { correct: true },
      { correct: true },
      { correct: false },
    ], TODAY);
    expect(stats.reviews).toBe(5);
    expect(stats.cardsStudied).toBe(1);
    expect(stats.fresh).toBe(1);
    expect(stats.mastered).toBe(1);
    expect(stats.streak).toBe(2);
    expect(stats.accuracy).toBe(67);
  });

  it('reports null accuracy before any quiz', () => {
    expect(overallStats([], {}, {}, [], TODAY).accuracy).toBeNull();
  });
});
