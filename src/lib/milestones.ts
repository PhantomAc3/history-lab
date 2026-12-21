/** Milestones ("seals") — small, original achievements derived from saved progress. */

import { computeLongestStreak } from './stats';
import { daysMeetingGoal } from './insights';
import { examPercent } from './exam';
import type { PersistedState } from '../types';

export interface Milestone {
  id: string;
  title: string;
  description: string;
  /** Current value, capped at target for display. */
  current: number;
  target: number;
  unlocked: boolean;
}

const masteredCount = (state: PersistedState): number =>
  Object.values(state.progress).filter((item) => item.interval >= 21).length;

export function computeMilestones(state: PersistedState): Milestone[] {
  const cardsStarted = Object.keys(state.progress).length;
  const stashed = Object.keys(state.stash).length;
  const stories = Object.keys(state.storiesRead).length;
  const dilemmasDone = new Set(state.dilemmas.map((entry) => entry.dilemmaId)).size;
  const longestStreak = computeLongestStreak(state.days);
  const goalDays = daysMeetingGoal(state, state.settings.dailyIdeas);
  const bestExam = state.exams
    .filter((attempt) => attempt.total >= 10)
    .reduce((best, attempt) => Math.max(best, examPercent(attempt.correct, attempt.total)), 0);
  const mastered = masteredCount(state);

  const defs: Array<Omit<Milestone, 'current' | 'unlocked'> & { raw: number }> = [
    {
      id: 'first-review',
      title: 'First review',
      description: 'Grade your first flashcard or answer a quiz question.',
      raw: cardsStarted,
      target: 1,
    },
    {
      id: 'own-voice',
      title: 'Own voice',
      description: 'Publish an idea of your own to the feed.',
      raw: state.ownInsights.length,
      target: 1,
    },
    {
      id: 'stasher',
      title: 'Stasher',
      description: 'Save five ideas to your stash.',
      raw: stashed,
      target: 5,
    },
    {
      id: 'daily-reader',
      title: 'Daily reader',
      description: 'Meet your daily idea goal on any day.',
      raw: goalDays,
      target: 1,
    },
    {
      id: 'storyteller',
      title: 'Storyteller',
      description: 'Finish three daily stories.',
      raw: stories,
      target: 3,
    },
    {
      id: 'first-dilemma',
      title: 'In their shoes',
      description: 'Complete your first dilemma.',
      raw: dilemmasDone,
      target: 1,
    },
    {
      id: 'dilemma-explorer',
      title: 'Dilemma explorer',
      description: 'Complete two different dilemmas.',
      raw: dilemmasDone,
      target: 2,
    },
    {
      id: 'week-one',
      title: 'Seven-day streak',
      description: 'Study on seven consecutive days.',
      raw: longestStreak,
      target: 7,
    },
    {
      id: 'exam-ace',
      title: 'Exam ace',
      description: 'Score 80% or more on a practice exam of 10+ questions.',
      raw: bestExam,
      target: 80,
    },
    {
      id: 'era-scholar',
      title: 'Era scholar',
      description: 'Master ten flashcards (review interval of 21+ days).',
      raw: mastered,
      target: 10,
    },
  ];

  return defs.map(({ raw, ...rest }) => ({
    ...rest,
    current: Math.min(raw, rest.target),
    unlocked: raw >= rest.target,
  }));
}

export function countUnlocked(milestones: Milestone[]): number {
  return milestones.filter((item) => item.unlocked).length;
}
