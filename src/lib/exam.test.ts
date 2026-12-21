import { describe, expect, it } from 'vitest';
import {
  buildExam,
  EXAM_SIZES,
  examPercent,
  examPool,
  formatClock,
  formatElapsed,
  gradeExam,
  scoreBand,
  SECONDS_PER_QUESTION,
  shuffle,
} from './exam';
import type { QuizRef } from '../types';

function ref(id: string, topicId: string, eraId = 'era-a'): QuizRef {
  return {
    item: { id, type: 'short', prompt: `Question ${id}`, acceptedAnswers: [id] },
    eraId,
    eraTitle: `Era ${eraId}`,
    topicId,
    topicTitle: `Topic ${topicId}`,
  };
}

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

describe('examPool', () => {
  const pool = [ref('q1', 't1', 'era-a'), ref('q2', 't2', 'era-a'), ref('q3', 't3', 'era-b')];

  it('returns every question for the "all" scope', () => {
    expect(examPool(pool, 'all')).toHaveLength(3);
  });

  it('filters by era id', () => {
    expect(examPool(pool, 'era-a').map((item) => item.item.id)).toEqual(['q1', 'q2']);
    expect(examPool(pool, 'era-b').map((item) => item.item.id)).toEqual(['q3']);
    expect(examPool(pool, 'missing')).toEqual([]);
  });
});

describe('buildExam', () => {
  it('returns the requested number of unique questions without mutating the pool', () => {
    const pool = [
      ...Array.from({ length: 5 }, (_, i) => ref(`a${i + 1}`, 't1')),
      ...Array.from({ length: 5 }, (_, i) => ref(`b${i + 1}`, 't2')),
    ];
    const before = pool.map((item) => item.item.id);
    const exam = buildExam(pool, 6, seeded(42));

    expect(exam).toHaveLength(6);
    expect(new Set(exam.map((item) => item.item.id)).size).toBe(6);
    expect(pool.map((item) => item.item.id)).toEqual(before);
    for (const picked of exam) expect(pool).toContain(picked);
  });

  it('rotates across topics so one topic cannot dominate a short exam', () => {
    const pool = [
      ...Array.from({ length: 6 }, (_, i) => ref(`t1-${i}`, 't1')),
      ...Array.from({ length: 2 }, (_, i) => ref(`t2-${i}`, 't2')),
      ...Array.from({ length: 2 }, (_, i) => ref(`t3-${i}`, 't3')),
    ];
    const exam = buildExam(pool, 3, seeded(7));
    const topics = exam.map((item) => item.topicId).sort();
    expect(topics).toEqual(['t1', 't2', 't3']);
  });

  it('returns every available question when the pool is smaller than the size', () => {
    const pool = [ref('q1', 't1'), ref('q2', 't2'), ref('q3', 't1')];
    const exam = buildExam(pool, 20, seeded(1));
    expect(exam).toHaveLength(3);
    expect(new Set(exam.map((item) => item.item.id)).size).toBe(3);
  });

  it('returns an empty exam for an empty pool', () => {
    expect(buildExam([], 10)).toEqual([]);
  });

  it('advertises the standard exam lengths', () => {
    expect([...EXAM_SIZES]).toEqual([5, 10, 15, 20]);
    expect(SECONDS_PER_QUESTION).toBe(60);
  });
});

describe('shuffle', () => {
  it('returns a permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5];
    const output = shuffle(input, seeded(9));
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...output].sort((a, b) => a - b)).toEqual(input);
  });
});

describe('gradeExam', () => {
  const items = [ref('q1', 't1'), ref('q2', 't1'), ref('q3', 't2'), ref('q4', 't2')];

  it('counts correct, wrong and unanswered questions', () => {
    const results = gradeExam(items, { q1: true, q2: false, q3: undefined });
    expect(results.total).toBe(4);
    expect(results.answered).toBe(2);
    expect(results.correct).toBe(1);
    expect(results.wrongItemIds).toEqual(['q2', 'q3', 'q4']);
  });

  it('breaks the score down by topic', () => {
    const results = gradeExam(items, { q1: true, q2: true, q3: true, q4: false });
    expect(results.byTopic).toEqual({
      t1: { correct: 2, total: 2 },
      t2: { correct: 1, total: 2 },
    });
    expect(results.wrongItemIds).toEqual(['q4']);
  });

  it('handles an empty exam', () => {
    expect(gradeExam([], {})).toEqual({
      total: 0,
      answered: 0,
      correct: 0,
      byTopic: {},
      wrongItemIds: [],
    });
  });
});

describe('examPercent', () => {
  it('rounds to the nearest whole percent', () => {
    expect(examPercent(2, 3)).toBe(67);
    expect(examPercent(1, 3)).toBe(33);
    expect(examPercent(10, 10)).toBe(100);
  });

  it('returns zero for an empty exam instead of NaN', () => {
    expect(examPercent(0, 0)).toBe(0);
  });
});

describe('scoreBand', () => {
  it('maps percentages to the right band at each boundary', () => {
    expect(scoreBand(100).label).toBe('Distinction');
    expect(scoreBand(90).label).toBe('Distinction');
    expect(scoreBand(89).label).toBe('Strong pass');
    expect(scoreBand(75).label).toBe('Strong pass');
    expect(scoreBand(74).label).toBe('Pass');
    expect(scoreBand(60).label).toBe('Pass');
    expect(scoreBand(59).label).toBe('Getting there');
    expect(scoreBand(40).label).toBe('Getting there');
    expect(scoreBand(39).label).toBe('Needs revision');
    expect(scoreBand(0).label).toBe('Needs revision');
  });

  it('chooses an encouraging tone for low scores and a calm one for high scores', () => {
    expect(scoreBand(95).tone).toBe('sage');
    expect(scoreBand(80).tone).toBe('sage');
    expect(scoreBand(65).tone).toBe('brass');
    expect(scoreBand(20).tone).toBe('clay');
    expect(scoreBand(95).note).not.toHaveLength(0);
  });
});

describe('time formatting', () => {
  it('formats a countdown clock as mm:ss', () => {
    expect(formatClock(600)).toBe('10:00');
    expect(formatClock(95)).toBe('01:35');
    expect(formatClock(59)).toBe('00:59');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-10)).toBe('00:00');
    expect(formatClock(59.6)).toBe('01:00');
  });

  it('formats an elapsed duration in a readable way', () => {
    expect(formatElapsed(0)).toBe('0s');
    expect(formatElapsed(45)).toBe('45s');
    expect(formatElapsed(60)).toBe('1m 00s');
    expect(formatElapsed(125)).toBe('2m 05s');
    expect(formatElapsed(3601)).toBe('60m 01s');
  });
});
