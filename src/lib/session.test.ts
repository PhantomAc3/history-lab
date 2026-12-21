import { describe, expect, it } from 'vitest';
import { buildSession, countDue, type SessionCard } from './session';
import type { CardProgress, CardRef } from '../types';

const TODAY = '2026-03-01';

function ref(id: string, eraId = 'era-a', topicId = 'topic-1'): CardRef {
  return {
    card: { id, prompt: `Prompt ${id}`, answer: `Answer ${id}` },
    eraId,
    eraTitle: eraId,
    topicId,
    topicTitle: topicId,
  };
}

function progress(id: string, overrides: Partial<CardProgress> = {}): CardProgress {
  return {
    cardId: id,
    ef: 2.5,
    interval: 6,
    repetitions: 2,
    lapses: 0,
    due: TODAY,
    lastReviewed: '2026-02-23',
    lastQuality: 4,
    ...overrides,
  };
}

const refs = [ref('a'), ref('b'), ref('c'), ref('d', 'era-b', 'topic-2')];

describe('buildSession', () => {
  it('includes due cards and caps new cards', () => {
    const progressMap = { a: progress('a') };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'due', newLimit: 1, limit: 10 });
    const ids = queue.map((item) => item.card.id);
    expect(ids).toEqual(['a', 'b']);
  });

  it('excludes cards scheduled for the future', () => {
    const progressMap = {
      a: progress('a', { due: '2026-03-05' }),
      b: progress('b', { due: '2026-02-28' }),
    };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'due', newLimit: 0 });
    expect(queue.map((item) => item.card.id)).toEqual(['b']);
  });

  it('sorts due cards oldest first', () => {
    const progressMap = {
      a: progress('a', { due: '2026-03-01' }),
      b: progress('b', { due: '2026-02-20' }),
    };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'due', newLimit: 0 });
    expect(queue.map((item) => item.card.id)).toEqual(['b', 'a']);
  });

  it('returns only unseen cards in new mode', () => {
    const progressMap = { a: progress('a') };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'new' });
    expect(queue.map((item) => item.card.id)).toEqual(['b', 'c', 'd']);
  });

  it('builds a missed queue ordered by lapses then quality', () => {
    const progressMap = {
      a: progress('a', { lapses: 1, lastQuality: 1 }),
      b: progress('b', { lapses: 3, lastQuality: 2 }),
      c: progress('c', { lapses: 0, lastQuality: 4 }),
      d: progress('d', { lapses: 2, lastQuality: 1 }),
    };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'missed' });
    expect(queue.map((item) => item.card.id)).toEqual(['b', 'd', 'a']);
  });

  it('scopes by era and topic', () => {
    const byEra = buildSession(refs, {}, TODAY, { mode: 'new', eraId: 'era-b' });
    expect(byEra.map((item) => item.card.id)).toEqual(['d']);

    const byTopic = buildSession(refs, {}, TODAY, { mode: 'new', topicId: 'topic-1' });
    expect(byTopic.map((item) => item.card.id)).toEqual(['a', 'b', 'c']);
  });

  it('respects the hard limit', () => {
    const queue = buildSession(refs, {}, TODAY, { mode: 'new', limit: 2 });
    expect(queue).toHaveLength(2);
  });

  it('puts due, new and later cards in order for "all"', () => {
    const progressMap = {
      a: progress('a', { due: '2026-03-10' }),
      b: progress('b', { due: '2026-02-25' }),
    };
    const queue = buildSession(refs, progressMap, TODAY, { mode: 'all' });
    expect(queue.map((item) => item.card.id)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('never mutates the input progress', () => {
    const progressMap = { a: progress('a') };
    const snapshot = JSON.parse(JSON.stringify(progressMap));
    buildSession(refs, progressMap, TODAY, { mode: 'due' });
    expect(progressMap).toEqual(snapshot);
  });
});

describe('countDue', () => {
  it('counts due and unseen cards, optionally scoped', () => {
    const progressMap = { a: progress('a'), b: progress('b', { due: '2026-04-01' }) };
    expect(countDue(refs, progressMap, TODAY)).toEqual({ due: 1, fresh: 2 });
    expect(countDue(refs, progressMap, TODAY, 'era-b')).toEqual({ due: 0, fresh: 1 });
  });
});

// Type-level sanity check for the exported session shape.
const _typecheck: SessionCard | null = null;
void _typecheck;
