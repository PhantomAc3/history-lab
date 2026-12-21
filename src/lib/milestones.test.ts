import { describe, expect, it } from 'vitest';
import { computeMilestones, countUnlocked, type Milestone } from './milestones';
import { defaultState } from './storage';
import type { CardProgress, ExamAttempt, PersistedState } from '../types';

function progress(cardId: string, interval: number): CardProgress {
  return {
    cardId,
    ef: 2.5,
    interval,
    repetitions: 3,
    lapses: 0,
    due: '2026-04-01',
    lastReviewed: '2026-03-01',
    lastQuality: 4,
  };
}

function attempt(id: string, correct: number, total: number): ExamAttempt {
  return {
    id,
    at: '2026-03-01T10:00:00.000Z',
    date: '2026-03-01',
    scope: 'all',
    total,
    answered: total,
    correct,
    durationSec: 120,
    byTopic: {},
    wrongItemIds: [],
  };
}

function milestones(state: PersistedState): Map<string, Milestone> {
  return new Map(computeMilestones(state).map((item) => [item.id, item]));
}

function base(): PersistedState {
  return defaultState();
}

describe('computeMilestones', () => {
  it('starts with ten locked milestones at zero progress', () => {
    const list = computeMilestones(base());
    expect(list).toHaveLength(10);
    expect(list.every((item) => !item.unlocked)).toBe(true);
    expect(list.every((item) => item.current === 0)).toBe(true);
    expect(countUnlocked(list)).toBe(0);
  });

  it('unlocks First review once any card has progress and caps the display value', () => {
    const state = base();
    state.progress.c1 = progress('c1', 1);
    state.progress.c2 = progress('c2', 1);
    expect(milestones(state).get('first-review')).toMatchObject({ unlocked: true, current: 1, target: 1 });
  });

  it('unlocks Own voice after publishing an idea', () => {
    const state = base();
    state.ownInsights.push({ id: 'own-1', text: 'An idea.', createdAt: '2026-03-01T10:00:00.000Z' });
    expect(milestones(state).get('own-voice')).toMatchObject({ unlocked: true, current: 1, target: 1 });
  });

  it('unlocks Stasher at five stashed ideas', () => {
    const state = base();
    for (let i = 0; i < 4; i += 1) {
      state.stash[`i-${i}`] = { insightId: `i-${i}`, collection: 'General', savedAt: '2026-03-01T10:00:00.000Z' };
    }
    expect(milestones(state).get('stasher')).toMatchObject({ unlocked: false, current: 4, target: 5 });
    state.stash['i-4'] = { insightId: 'i-4', collection: 'General', savedAt: '2026-03-01T10:00:00.000Z' };
    expect(milestones(state).get('stasher')).toMatchObject({ unlocked: true, current: 5, target: 5 });
  });

  it('unlocks Daily reader when the daily idea goal is met on any day', () => {
    const state = base();
    state.ideasRead['2026-03-01'] = ['a', 'b'];
    expect(milestones(state).get('daily-reader')?.unlocked).toBe(false);
    state.ideasRead['2026-03-02'] = ['a', 'b', 'c'];
    expect(milestones(state).get('daily-reader')).toMatchObject({ unlocked: true, current: 1, target: 1 });

    const custom = base();
    custom.settings.dailyIdeas = 1;
    custom.ideasRead['2026-03-01'] = ['a'];
    expect(milestones(custom).get('daily-reader')?.unlocked).toBe(true);
  });

  it('unlocks Storyteller after three different stories', () => {
    const state = base();
    state.storiesRead.s1 = { storyId: 's1', date: '2026-03-01', at: '2026-03-01T10:00:00.000Z' };
    state.storiesRead.s2 = { storyId: 's2', date: '2026-03-02', at: '2026-03-02T10:00:00.000Z' };
    expect(milestones(state).get('storyteller')).toMatchObject({ unlocked: false, current: 2, target: 3 });
    state.storiesRead.s3 = { storyId: 's3', date: '2026-03-03', at: '2026-03-03T10:00:00.000Z' };
    expect(milestones(state).get('storyteller')).toMatchObject({ unlocked: true, current: 3, target: 3 });
  });

  it('counts distinct dilemmas, so replays do not double-count', () => {
    const state = base();
    const run = (id: string, dilemmaId: string) => ({
      id,
      dilemmaId,
      date: '2026-03-01',
      at: '2026-03-01T10:00:00.000Z',
      path: ['a'],
      profile: {},
    });
    state.dilemmas.push(run('r1', 'first'));
    expect(milestones(state).get('first-dilemma')?.unlocked).toBe(true);
    expect(milestones(state).get('dilemma-explorer')).toMatchObject({ unlocked: false, current: 1, target: 2 });

    state.dilemmas.push(run('r2', 'first'));
    expect(milestones(state).get('dilemma-explorer')?.current).toBe(1);

    state.dilemmas.push(run('r3', 'second'));
    expect(milestones(state).get('dilemma-explorer')).toMatchObject({ unlocked: true, current: 2, target: 2 });
  });

  it('unlocks Seven-day streak only for seven consecutive active days', () => {
    const state = base();
    for (let day = 1; day <= 6; day += 1) state.days[`2026-03-0${day}`] = 1;
    state.days['2026-03-08'] = 1; // gap on the 7th
    expect(milestones(state).get('week-one')).toMatchObject({ unlocked: false, current: 6, target: 7 });

    state.days['2026-03-07'] = 1;
    expect(milestones(state).get('week-one')).toMatchObject({ unlocked: true, current: 7, target: 7 });
  });

  it('unlocks Exam ace only for 80%+ on an exam of at least ten questions', () => {
    const state = base();
    state.exams.push(attempt('short-perfect', 9, 9));
    expect(milestones(state).get('exam-ace')?.unlocked).toBe(false);

    state.exams.push(attempt('long-weak', 7, 10));
    expect(milestones(state).get('exam-ace')?.unlocked).toBe(false);

    state.exams.push(attempt('long-pass', 8, 10));
    expect(milestones(state).get('exam-ace')).toMatchObject({ unlocked: true, current: 80, target: 80 });

    const better = base();
    better.exams.push(attempt('great', 18, 20));
    expect(milestones(better).get('exam-ace')).toMatchObject({ unlocked: true, current: 80, target: 80 });
    expect(milestones(better).get('exam-ace')?.current).toBe(80);
  });

  it('unlocks Era scholar after mastering ten cards with a 21+ day interval', () => {
    const state = base();
    for (let i = 0; i < 9; i += 1) state.progress[`c${i}`] = progress(`c${i}`, 21);
    state.progress.almost = progress('almost', 20);
    expect(milestones(state).get('era-scholar')).toMatchObject({ unlocked: false, current: 9, target: 10 });

    state.progress.c9 = progress('c9', 45);
    expect(milestones(state).get('era-scholar')).toMatchObject({ unlocked: true, current: 10, target: 10 });
  });

  it('countUnlocked matches the number of unlocked milestones', () => {
    const state = base();
    state.stash.i1 = { insightId: 'i1', collection: 'General', savedAt: '2026-03-01T10:00:00.000Z' };
    state.progress.c1 = progress('c1', 1);
    state.exams.push(attempt('e1', 9, 10));
    state.dilemmas.push({ id: 'd1', dilemmaId: 'x', date: '2026-03-01', at: '2026-03-01T10:00:00.000Z', path: [], profile: {} });
    const list = computeMilestones(state);
    expect(list.filter((item) => item.unlocked).map((item) => item.id).sort()).toEqual([
      'exam-ace',
      'first-dilemma',
      'first-review',
    ]);
    expect(countUnlocked(list)).toBe(3);
  });
});
