import { describe, expect, it } from 'vitest';
import {
  buildFeed,
  cleanCollection,
  cleanInsightText,
  cleanSource,
  daysMeetingGoal,
  GENERAL_COLLECTION,
  ideasReadOn,
  MAX_COLLECTION_LENGTH,
  MAX_INSIGHT_LENGTH,
  MAX_SOURCE_LENGTH,
  stashCollections,
  type TopicInfo,
} from './insights';
import type { InsightRef, OwnInsight, StashEntry } from '../types';

function builtin(id: string): InsightRef {
  return {
    id,
    text: `Built-in ${id}`,
    eraId: 'era-a',
    eraTitle: 'Era A',
    topicId: 'topic-a',
    topicTitle: 'Topic A',
    own: false,
  };
}

function own(id: string, createdAt: string, extra: Partial<OwnInsight> = {}): OwnInsight {
  return { id, text: `Own ${id}`, createdAt, ...extra };
}

function stashEntry(insightId: string, collection: string): StashEntry {
  return { insightId, collection, savedAt: '2026-03-01T10:00:00.000Z' };
}

describe('buildFeed', () => {
  const topics: Record<string, TopicInfo> = {
    'topic-a': { eraId: 'era-a', eraTitle: 'Era A', topicTitle: 'Topic A' },
  };
  const lookup = (topicId: string) => topics[topicId] ?? null;

  it('lists own ideas newest first, then the built-in ideas in order', () => {
    const ownList = [
      own('own-1', '2026-03-01T10:00:00.000Z'),
      own('own-2', '2026-03-02T10:00:00.000Z'),
    ];
    const feed = buildFeed([builtin('b1'), builtin('b2')], ownList, lookup);
    expect(feed.map((item) => item.id)).toEqual(['own-2', 'own-1', 'b1', 'b2']);
    expect(feed.filter((item) => item.own).map((item) => item.id)).toEqual(['own-2', 'own-1']);
    expect(feed[2].own).toBe(false);
  });

  it('resolves the topic of an own idea and keeps its source and timestamp', () => {
    const item = own('own-1', '2026-03-01T10:00:00.000Z', { topicId: 'topic-a', source: 'My notes' });
    const feed = buildFeed([], [item], lookup);
    expect(feed[0]).toMatchObject({
      id: 'own-1',
      text: 'Own own-1',
      source: 'My notes',
      eraId: 'era-a',
      eraTitle: 'Era A',
      topicId: 'topic-a',
      topicTitle: 'Topic A',
      own: true,
      createdAt: '2026-03-01T10:00:00.000Z',
    });
  });

  it('leaves topic fields empty when an own idea has no topic or an unknown one', () => {
    const feed = buildFeed([], [own('plain', '2026-03-01T10:00:00.000Z')], lookup);
    expect(feed[0]).toMatchObject({
      id: 'plain',
      eraId: null,
      eraTitle: null,
      topicId: null,
      topicTitle: null,
      own: true,
    });

    const orphan = buildFeed([], [own('orphan', '2026-03-01T10:00:00.000Z', { topicId: 'gone' })], lookup);
    expect(orphan[0].topicId).toBeNull();
    expect(orphan[0].topicTitle).toBeNull();
    expect(orphan[0].text).toBe('Own orphan');
  });

  it('returns an empty feed when there is nothing to show', () => {
    expect(buildFeed([], [], lookup)).toEqual([]);
  });
});

describe('daily idea goal helpers', () => {
  it('counts ideas read on a given date', () => {
    const state = { ideasRead: { '2026-03-01': ['a', 'b'] } };
    expect(ideasReadOn(state, '2026-03-01')).toBe(2);
    expect(ideasReadOn(state, '2026-03-02')).toBe(0);
    expect(ideasReadOn({ ideasRead: {} }, '2026-03-01')).toBe(0);
  });

  it('counts the days that met the goal', () => {
    const state = {
      ideasRead: {
        '2026-03-01': ['a', 'b', 'c'],
        '2026-03-02': ['a', 'b'],
        '2026-03-03': ['a', 'b', 'c', 'd'],
      },
    };
    expect(daysMeetingGoal(state, 3)).toBe(2);
    expect(daysMeetingGoal(state, 2)).toBe(3);
    expect(daysMeetingGoal(state, 5)).toBe(0);
    expect(daysMeetingGoal({ ideasRead: {} }, 1)).toBe(0);
  });

  it('treats a goal below one as one', () => {
    const state = { ideasRead: { '2026-03-01': ['a'], '2026-03-02': ['b'] } };
    expect(daysMeetingGoal(state, 0)).toBe(2);
  });
});

describe('stashCollections', () => {
  it('always lists General first, then the other collections alphabetically', () => {
    const stash: Record<string, StashEntry> = {
      a: stashEntry('a', 'Work'),
      b: stashEntry('b', 'Archive'),
      c: stashEntry('c', GENERAL_COLLECTION),
      d: stashEntry('d', 'Work'),
    };
    expect(stashCollections(stash)).toEqual(['General', 'Archive', 'Work']);
  });

  it('returns only General for an empty stash or one with blank collection names', () => {
    expect(stashCollections({})).toEqual(['General']);
    expect(stashCollections({ a: stashEntry('a', '') })).toEqual(['General']);
  });
});

describe('cleaners', () => {
  it('normalises collection names', () => {
    expect(cleanCollection('  My   reads  ')).toBe('My reads');
    expect(cleanCollection('   ')).toBe(GENERAL_COLLECTION);
    expect(cleanCollection('x'.repeat(60))).toHaveLength(MAX_COLLECTION_LENGTH);
  });

  it('normalises idea text without losing paragraphs', () => {
    expect(cleanInsightText('  Hello   world  ')).toBe('Hello world');
    expect(cleanInsightText('Para one.\n\n\n\nPara two.')).toBe('Para one.\n\nPara two.');
    expect(cleanInsightText('  \n  ')).toBe('');
    expect(cleanInsightText('y'.repeat(MAX_INSIGHT_LENGTH + 50))).toHaveLength(MAX_INSIGHT_LENGTH);
  });

  it('normalises source labels', () => {
    expect(cleanSource('  Reading:   Chapter   4 ')).toBe('Reading: Chapter 4');
    expect(cleanSource('   ')).toBe('');
    expect(cleanSource('z'.repeat(MAX_SOURCE_LENGTH + 10))).toHaveLength(MAX_SOURCE_LENGTH);
  });
});
