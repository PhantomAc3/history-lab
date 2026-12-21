import { describe, expect, it } from 'vitest';
import {
  GRADE,
  INITIAL_EF,
  MAX_INTERVAL_DAYS,
  MIN_EF,
  formatInterval,
  nextEf,
  previewIntervals,
  schedule,
} from './sm2';

const TODAY = '2026-03-01';

describe('nextEf', () => {
  it('starts at 2.5 and rewards easy answers', () => {
    expect(INITIAL_EF).toBe(2.5);
    expect(nextEf(2.5, 5)).toBeCloseTo(2.6, 4);
  });

  it('keeps EF unchanged for a "good" answer', () => {
    expect(nextEf(2.5, 4)).toBeCloseTo(2.5, 4);
  });

  it('penalises hard and failed answers', () => {
    expect(nextEf(2.5, 3)).toBeCloseTo(2.36, 4);
    expect(nextEf(2.5, 1)).toBeCloseTo(1.96, 4);
    expect(nextEf(2.5, 0)).toBeCloseTo(1.7, 4);
  });

  it('never falls below the 1.3 floor', () => {
    let ef = 2.5;
    for (let i = 0; i < 20; i += 1) ef = nextEf(ef, 0);
    expect(ef).toBe(MIN_EF);
  });
});

describe('schedule', () => {
  it('schedules a new card for tomorrow after "good"', () => {
    const result = schedule({ cardId: 'c1' }, GRADE.good, TODAY);
    expect(result).toMatchObject({
      cardId: 'c1',
      repetitions: 1,
      interval: 1,
      lapses: 0,
      due: '2026-03-02',
      lastReviewed: TODAY,
      lastQuality: GRADE.good,
    });
    expect(result.ef).toBeCloseTo(2.5, 4);
  });

  it('raises EF for an easy new card', () => {
    const result = schedule({ cardId: 'c1' }, GRADE.easy, TODAY);
    expect(result.ef).toBeCloseTo(2.6, 4);
    expect(result.interval).toBe(1);
  });

  it('uses the classic 1 → 6 → interval×EF sequence', () => {
    const first = schedule({ cardId: 'c1' }, GRADE.good, TODAY);
    const second = schedule(first, GRADE.good, first.due);
    expect(second.interval).toBe(6);
    expect(second.due).toBe('2026-03-08');

    const third = schedule(second, GRADE.good, second.due);
    expect(third.interval).toBe(Math.round(6 * 2.5));
    expect(third.repetitions).toBe(3);
  });

  it('resets repetitions and increments lapses on "again"', () => {
    const mature = schedule(
      { cardId: 'c1', ef: 2.5, interval: 15, repetitions: 3, lapses: 0 },
      GRADE.again,
      TODAY,
    );
    expect(mature).toMatchObject({
      repetitions: 0,
      interval: 1,
      lapses: 1,
      due: '2026-03-02',
      lastQuality: GRADE.again,
    });
    expect(mature.ef).toBeCloseTo(1.96, 4);
  });

  it('treats "hard" as a pass but lowers EF', () => {
    const result = schedule({ cardId: 'c1' }, GRADE.hard, TODAY);
    expect(result.repetitions).toBe(1);
    expect(result.interval).toBe(1);
    expect(result.ef).toBeCloseTo(2.36, 4);
  });

  it('handles month and year boundaries', () => {
    const result = schedule(
      { cardId: 'c1', ef: 2.5, interval: 6, repetitions: 2 },
      GRADE.good,
      '2026-12-28',
    );
    expect(result.interval).toBe(15);
    expect(result.due).toBe('2027-01-12');
  });

  it('caps absurd intervals', () => {
    const result = schedule(
      { cardId: 'c1', ef: 3.5, interval: 3000, repetitions: 10 },
      GRADE.easy,
      TODAY,
    );
    expect(result.interval).toBe(MAX_INTERVAL_DAYS);
  });

  it('throws without a card id', () => {
    expect(() => schedule(null, GRADE.good, TODAY)).toThrow(/cardId/);
  });
});

describe('formatInterval', () => {
  it('formats days, months and years', () => {
    expect(formatInterval(1)).toBe('1 day');
    expect(formatInterval(6)).toBe('6 days');
    expect(formatInterval(30)).toBe('1 month');
    expect(formatInterval(365)).toBe('1 year');
  });
});

describe('previewIntervals', () => {
  it('returns a label for every grade button', () => {
    const preview = previewIntervals(null, TODAY);
    expect(preview.again).toBe('1 day');
    expect(preview.good).toBe('1 day');
    expect(Object.keys(preview).sort()).toEqual(['again', 'easy', 'good', 'hard']);
  });
});
