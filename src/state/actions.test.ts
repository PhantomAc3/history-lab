import { describe, expect, it } from 'vitest';
import {
  applyGrade,
  applyQuizAnswer,
  deleteOwnInsight,
  dismissIdea,
  markIdeaRead,
  markStoryRead,
  moveStashedIdea,
  publishInsight,
  recordDilemma,
  recordExam,
  resetProgress,
  stashIdea,
  unstashIdea,
  updateSettings,
} from './actions';
import { defaultState } from '../lib/storage';
import { MAX_INSIGHT_LENGTH } from '../lib/insights';
import type { QuizItem } from '../types';

const NOW = new Date(2026, 2, 1, 9, 30);

const mcq: QuizItem = {
  id: 'q1',
  type: 'mcq',
  prompt: 'Pick one',
  options: ['a', 'b'],
  answerIndex: 0,
  cardId: 'c1',
};

describe('applyGrade', () => {
  it('creates progress, logs the review and counts the day', () => {
    const state = applyGrade(defaultState(), 'c1', 'era-a', 4, NOW);
    const progress = state.progress.c1;
    expect(progress).toMatchObject({ repetitions: 1, interval: 1, due: '2026-03-02' });
    expect(state.days['2026-03-01']).toBe(1);
    expect(state.reviews).toHaveLength(1);
    expect(state.reviews[0]).toMatchObject({ cardId: 'c1', eraId: 'era-a', quality: 4 });
  });

  it('increments the day counter on repeat reviews', () => {
    let state = applyGrade(defaultState(), 'c1', 'era-a', 4, NOW);
    state = applyGrade(state, 'c2', 'era-a', 4, NOW);
    expect(state.days['2026-03-01']).toBe(2);
  });

  it('resets a mature card after a lapse', () => {
    let state = applyGrade(defaultState(), 'c1', 'era-a', 5, NOW);
    state = applyGrade(state, 'c1', 'era-a', 5, new Date(2026, 2, 2));
    state = applyGrade(state, 'c1', 'era-a', 5, new Date(2026, 2, 8));
    expect(state.progress.c1.repetitions).toBe(3);

    state = applyGrade(state, 'c1', 'era-a', 1, new Date(2026, 2, 20));
    expect(state.progress.c1).toMatchObject({ repetitions: 0, lapses: 1, interval: 1 });
  });
});

describe('applyQuizAnswer', () => {
  it('grades the linked card and records the answer', () => {
    const state = applyQuizAnswer(defaultState(), 'topic-1', mcq, true, NOW);
    expect(state.progress.c1).toMatchObject({ repetitions: 1, lastQuality: 4 });
    expect(state.quizLog).toHaveLength(1);
    expect(state.days['2026-03-01']).toBe(1);
  });

  it('treats a wrong answer as a lapse', () => {
    let state = applyQuizAnswer(defaultState(), 'topic-1', mcq, true, NOW);
    state = applyQuizAnswer(state, 'topic-1', mcq, false, new Date(2026, 2, 2));
    expect(state.progress.c1).toMatchObject({ repetitions: 0, lapses: 1, lastQuality: 1 });
    expect(state.quizLog.map((entry) => entry.correct)).toEqual([true, false]);
  });

  it('records unlinked quiz items without touching progress', () => {
    const state = applyQuizAnswer(defaultState(), 'topic-1', { ...mcq, cardId: undefined }, true, NOW);
    expect(state.progress).toEqual({});
    expect(state.quizLog).toHaveLength(1);
  });
});

describe('settings and reset', () => {
  it('patches settings immutably', () => {
    const before = defaultState();
    const after = updateSettings(before, { newPerSession: 5 });
    expect(after.settings.newPerSession).toBe(5);
    expect(before.settings.newPerSession).toBe(10);
  });

  it('reset clears progress but keeps settings', () => {
    let state = applyGrade(defaultState(), 'c1', 'era-a', 4, NOW);
    state = updateSettings(state, { sessionSize: 50 });
    const reset = resetProgress(state);
    expect(reset.progress).toEqual({});
    expect(reset.days).toEqual({});
    expect(reset.reviews).toEqual([]);
    expect(reset.settings.sessionSize).toBe(50);
  });

  it('reset clears the new activity sections but keeps learner-written ideas', () => {
    let state = applyGrade(defaultState(), 'c1', 'era-a', 4, NOW);
    state = stashIdea(state, 'i-1', 'Favourites', NOW);
    state = dismissIdea(state, 'i-2', NOW);
    state = publishInsight(state, { text: 'My own idea' }, NOW);
    state = markStoryRead(state, 'story-1', NOW);
    state = recordDilemma(state, { dilemmaId: 'd1', path: ['c1'], profile: { v1: 2 } }, NOW);
    state = recordExam(
      state,
      { scope: 'all', total: 10, answered: 10, correct: 8, durationSec: 120, byTopic: {}, wrongItemIds: ['q1', 'q2'] },
      NOW,
    );

    const reset = resetProgress(state);
    expect(reset.stash).toEqual({});
    expect(reset.dismissed).toEqual({});
    expect(reset.ideasRead).toEqual({});
    expect(reset.storiesRead).toEqual({});
    expect(reset.dilemmas).toEqual([]);
    expect(reset.exams).toEqual([]);
    expect(reset.ownInsights).toEqual(state.ownInsights);
    expect(reset.settings).toEqual(state.settings);
  });
});

describe('ideas feed actions', () => {
  it('counts an idea as read once per day', () => {
    const before = defaultState();
    const once = markIdeaRead(before, 'i-1', NOW);
    expect(once.ideasRead['2026-03-01']).toEqual(['i-1']);
    expect(before.ideasRead).toEqual({});

    const again = markIdeaRead(once, 'i-1', NOW);
    expect(again).toBe(once);

    const twice = markIdeaRead(once, 'i-2', NOW);
    expect(twice.ideasRead['2026-03-01']).toEqual(['i-1', 'i-2']);

    const nextDay = markIdeaRead(twice, 'i-1', new Date(2026, 2, 2, 8, 0));
    expect(nextDay.ideasRead).toEqual({ '2026-03-01': ['i-1', 'i-2'], '2026-03-02': ['i-1'] });
  });

  it('stashes an idea, counts it as read and removes it again', () => {
    const stashed = stashIdea(defaultState(), 'i-1', '  Big   ideas ', NOW);
    expect(stashed.stash['i-1']).toEqual({
      insightId: 'i-1',
      collection: 'Big ideas',
      savedAt: NOW.toISOString(),
    });
    expect(stashed.ideasRead['2026-03-01']).toEqual(['i-1']);

    const general = stashIdea(defaultState(), 'i-2', undefined, NOW);
    expect(general.stash['i-2'].collection).toBe('General');

    const removed = unstashIdea(stashed, 'i-1');
    expect(removed.stash).toEqual({});
    expect(stashed.stash['i-1']).toBeDefined();
    expect(unstashIdea(removed, 'i-1')).toBe(removed);
  });

  it('moves a stashed idea between collections', () => {
    const stashed = stashIdea(defaultState(), 'i-1', 'General', NOW);
    const moved = moveStashedIdea(stashed, 'i-1', '  Exam   prep ');
    expect(moved.stash['i-1'].collection).toBe('Exam prep');
    expect(moved.stash['i-1'].savedAt).toBe(stashed.stash['i-1'].savedAt);
    expect(moveStashedIdea(moved, 'i-1', 'Exam prep')).toBe(moved);
    expect(moveStashedIdea(moved, 'missing', 'Other')).toBe(moved);
  });

  it('dismisses an idea and records the date', () => {
    const dismissed = dismissIdea(defaultState(), 'i-1', NOW);
    expect(dismissed.dismissed).toEqual({ 'i-1': '2026-03-01' });
    expect(dismissed.ideasRead['2026-03-01']).toEqual(['i-1']);
  });

  it('publishes a cleaned idea, counts it toward today and ignores empty text', () => {
    const before = defaultState();
    expect(publishInsight(before, { text: '   ' }, NOW)).toBe(before);

    const published = publishInsight(before, { text: '  My   takeaway. ', source: '  Lecture  2 ', topicId: 't1' }, NOW);
    expect(published.ownInsights).toHaveLength(1);
    expect(published.ownInsights[0]).toMatchObject({
      text: 'My takeaway.',
      source: 'Lecture 2',
      topicId: 't1',
      createdAt: NOW.toISOString(),
    });
    expect(published.ownInsights[0].id).toMatch(/^own-/);
    expect(published.ideasRead['2026-03-01']).toEqual([published.ownInsights[0].id]);

    const second = publishInsight(published, { text: 'Second idea' }, new Date(2026, 2, 1, 10, 0));
    expect(new Set(second.ownInsights.map((item) => item.id)).size).toBe(2);
    expect(second.ownInsights).toHaveLength(2);

    const long = publishInsight(before, { text: 'x'.repeat(MAX_INSIGHT_LENGTH + 100) }, NOW);
    expect(long.ownInsights[0].text).toHaveLength(MAX_INSIGHT_LENGTH);
  });

  it('deletes an own idea from the feed, stash, dismissals and read history', () => {
    let state = publishInsight(defaultState(), { text: 'Keep me' }, NOW);
    state = publishInsight(state, { text: 'Delete me' }, NOW);
    const [keep, drop] = state.ownInsights;
    state = stashIdea(state, drop.id, 'General', NOW);
    state = dismissIdea(state, keep.id, NOW);
    state = markIdeaRead(state, drop.id, new Date(2026, 2, 2, 9, 0));

    const after = deleteOwnInsight(state, drop.id);
    expect(after.ownInsights.map((item) => item.id)).toEqual([keep.id]);
    expect(after.stash[drop.id]).toBeUndefined();
    expect(after.ideasRead['2026-03-01']).not.toContain(drop.id);
    expect(after.ideasRead['2026-03-01']).toContain(keep.id);
    expect(after.ideasRead['2026-03-02']).toBeUndefined();
    expect(after.dismissed[keep.id]).toBe('2026-03-01');
    expect(deleteOwnInsight(after, 'not-mine')).toBe(after);
  });
});

describe('daily story, dilemmas and exams', () => {
  it('marks a story as read once and counts the day', () => {
    const before = defaultState();
    const read = markStoryRead(before, 'story-1', NOW);
    expect(read.storiesRead['story-1']).toEqual({
      storyId: 'story-1',
      date: '2026-03-01',
      at: NOW.toISOString(),
    });
    expect(read.days['2026-03-01']).toBe(1);
    expect(markStoryRead(read, 'story-1', new Date(2026, 2, 2))).toBe(read);
    expect(before.storiesRead).toEqual({});
  });

  it('records a completed dilemma and counts the day', () => {
    const path = ['c1', 'c2'];
    const profile = { v1: 2, v2: 1 };
    const after = recordDilemma(defaultState(), { dilemmaId: 'flooded-granary', path, profile }, NOW);
    expect(after.dilemmas).toHaveLength(1);
    expect(after.dilemmas[0]).toMatchObject({
      dilemmaId: 'flooded-granary',
      date: '2026-03-01',
      at: NOW.toISOString(),
      path: ['c1', 'c2'],
      profile: { v1: 2, v2: 1 },
    });
    expect(after.dilemmas[0].id).toMatch(/^dl-/);
    expect(after.days['2026-03-01']).toBe(1);

    path.push('c3');
    profile.v1 = 99;
    expect(after.dilemmas[0].path).toEqual(['c1', 'c2']);
    expect(after.dilemmas[0].profile.v1).toBe(2);
  });

  it('records a practice exam attempt', () => {
    const after = recordExam(
      defaultState(),
      {
        scope: 'ancient-river-valleys',
        total: 5,
        answered: 4,
        correct: 3,
        durationSec: 97,
        byTopic: { mesopotamia: { correct: 3, total: 4 } },
        wrongItemIds: ['q-meso-2'],
      },
      NOW,
    );
    expect(after.exams).toHaveLength(1);
    expect(after.exams[0]).toMatchObject({
      date: '2026-03-01',
      at: NOW.toISOString(),
      scope: 'ancient-river-valleys',
      total: 5,
      answered: 4,
      correct: 3,
      durationSec: 97,
      wrongItemIds: ['q-meso-2'],
    });
    expect(after.exams[0].id).toMatch(/^ex-/);
  });
});
