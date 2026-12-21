import { describe, expect, it } from 'vitest';
import {
  dailyIndex,
  dayNumber,
  dilemmaOfTheDay,
  nextDailyIndex,
  readingMinutes,
  storyOfTheDay,
  wordCount,
} from './daily';
import type { Dilemma, ReadingRef } from '../types';

function readingRef(id: string): ReadingRef {
  return {
    reading: { id, title: `Story ${id}`, body: 'Some body text.' },
    eraId: 'era-a',
    eraTitle: 'Era A',
    topicId: 'topic-a',
    topicTitle: 'Topic A',
    topicSummary: 'Summary.',
  };
}

function dilemma(id: string): Dilemma {
  return {
    schemaVersion: 1,
    id,
    title: `Dilemma ${id}`,
    subtitle: 'Sub',
    eraLabel: 'Era',
    estimatedMinutes: 4,
    setting: 'Setting.',
    start: 'a',
    values: [
      { id: 'v1', label: 'One', description: 'First.' },
      { id: 'v2', label: 'Two', description: 'Second.' },
    ],
    scenes: [
      {
        id: 'a',
        situation: 'Scene.',
        choices: [
          { id: 'c1', text: 'End', values: { v1: 1 }, next: null },
          { id: 'c2', text: 'End too', values: { v2: 1 }, next: null },
        ],
      },
      {
        id: 'b',
        situation: 'Other.',
        choices: [
          { id: 'c3', text: 'End', values: { v1: 1 }, next: null },
          { id: 'c4', text: 'End too', values: { v2: 1 }, next: null },
        ],
      },
    ],
    history: { heading: 'History', body: 'Body.' },
  };
}

describe('dayNumber', () => {
  it('counts whole days since 1970-01-01', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(dayNumber('1969-12-31')).toBe(-1);
    expect(dayNumber('2000-01-01')).toBe(10957);
  });

  it('increments by exactly one across month, year and DST boundaries', () => {
    expect(dayNumber('2026-03-29') - dayNumber('2026-03-28')).toBe(1);
    expect(dayNumber('2026-11-01') - dayNumber('2026-10-31')).toBe(1);
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
  });
});

describe('dailyIndex', () => {
  it('cycles through every index in order and wraps around', () => {
    const start = dayNumber('2026-01-01');
    const expected = ((start % 4) + 4) % 4;
    for (let offset = 0; offset < 12; offset += 1) {
      const iso = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
      expect(dailyIndex(4, iso)).toBe((expected + offset) % 4);
    }
  });

  it('handles dates before 1970 without returning a negative index', () => {
    const index = dailyIndex(5, '1969-12-31');
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(5);
  });

  it('applies an offset before wrapping', () => {
    const iso = '2026-06-15';
    expect(dailyIndex(5, iso, 1)).toBe((dailyIndex(5, iso) + 1) % 5);
    expect(dailyIndex(5, iso, 5)).toBe(dailyIndex(5, iso));
  });

  it('returns -1 for an empty rotation', () => {
    expect(dailyIndex(0, '2026-06-15')).toBe(-1);
    expect(dailyIndex(-3, '2026-06-15')).toBe(-1);
  });
});

describe('storyOfTheDay', () => {
  const refs = [readingRef('a'), readingRef('b'), readingRef('c')];

  it('is deterministic for a given date', () => {
    const first = storyOfTheDay(refs, '2026-04-10');
    const second = storyOfTheDay(refs, '2026-04-10');
    expect(first?.reading.id).toBe(second?.reading.id);
    expect(refs.map((ref) => ref.reading.id)).toContain(first?.reading.id);
  });

  it('rotates through every story as days pass', () => {
    const ids = new Set<string>();
    for (let day = 1; day <= 3; day += 1) {
      const iso = `2026-04-0${day}`;
      ids.add(storyOfTheDay(refs, iso)!.reading.id);
    }
    expect(ids.size).toBe(3);
    expect(storyOfTheDay(refs, '2026-04-04')?.reading.id).toBe(storyOfTheDay(refs, '2026-04-01')?.reading.id);
  });

  it('returns null when there are no readings', () => {
    expect(storyOfTheDay([], '2026-04-10')).toBeNull();
  });
});

describe('dilemmaOfTheDay', () => {
  const list = [dilemma('one'), dilemma('two')];

  it('is deterministic and rotates between dilemmas on consecutive days', () => {
    const today = dilemmaOfTheDay(list, '2026-04-10');
    const tomorrow = dilemmaOfTheDay(list, '2026-04-11');
    expect(today?.id).toBe(dilemmaOfTheDay(list, '2026-04-10')?.id);
    expect(tomorrow?.id).not.toBe(today?.id);
    expect(dilemmaOfTheDay(list, '2026-04-12')?.id).toBe(today?.id);
  });

  it('returns null when no dilemmas exist', () => {
    expect(dilemmaOfTheDay([], '2026-04-10')).toBeNull();
  });
});

describe('nextDailyIndex', () => {
  it('points at the following day’s pick', () => {
    expect(nextDailyIndex(3, '2026-04-10')).toBe(dailyIndex(3, '2026-04-11'));
    expect(nextDailyIndex(0, '2026-04-10')).toBe(-1);
  });
});

describe('readingMinutes', () => {
  it('counts whitespace-separated words', () => {
    expect(wordCount('  one   two\nthree\tfour ')).toBe(4);
    expect(wordCount('   ')).toBe(0);
  });

  it('estimates at about 200 words per minute, never below one', () => {
    const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ');
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes(words(50))).toBe(1);
    expect(readingMinutes(words(400))).toBe(2);
    expect(readingMinutes(words(1000))).toBe(5);
  });
});
