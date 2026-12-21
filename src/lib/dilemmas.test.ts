import { describe, expect, it } from 'vitest';
import {
  addChoiceToProfile,
  choiceTrail,
  dominantValues,
  findScene,
  profileTotal,
  remainingChoices,
  valueShare,
} from './dilemmas';
import type { DilemmaChoice, DilemmaScene, DilemmaValue } from '../types';

const value = (id: string, label = id): DilemmaValue => ({ id, label, description: `${label} description` });

const choice = (
  id: string,
  values: Record<string, number>,
  next: string | null = null,
  response?: string,
): DilemmaChoice => ({
  id,
  text: `Choice ${id}`,
  values,
  next,
  ...(response ? { response } : {}),
});

const scene = (id: string, choices: DilemmaChoice[]): DilemmaScene => ({
  id,
  situation: `Situation ${id}`,
  choices,
});

describe('addChoiceToProfile', () => {
  it('adds the choice weights without mutating the previous profile', () => {
    const before = { a: 1 };
    const after = addChoiceToProfile(before, choice('c', { a: 2, b: 1 }));
    expect(after).toEqual({ a: 3, b: 1 });
    expect(before).toEqual({ a: 1 });
  });

  it('starts from zero for values that have not been scored', () => {
    expect(addChoiceToProfile({}, choice('c', { b: 2 }))).toEqual({ b: 2 });
  });
});

describe('dominantValues', () => {
  const values = [value('a', 'A'), value('b', 'B'), value('c', 'C')];

  it('returns the single highest-scoring value', () => {
    expect(dominantValues(values, { a: 1, b: 4, c: 2 }).map((item) => item.id)).toEqual(['b']);
  });

  it('returns every value tied for the top score in the order the dilemma defines them', () => {
    expect(dominantValues(values, { c: 3, a: 3, b: 1 }).map((item) => item.id)).toEqual(['a', 'c']);
    expect(dominantValues(values, { a: 2, b: 2, c: 2 }).map((item) => item.id)).toEqual(['a', 'b', 'c']);
  });

  it('returns an empty list when nothing has been scored', () => {
    expect(dominantValues(values, {})).toEqual([]);
    expect(dominantValues(values, { a: 0, b: 0 })).toEqual([]);
  });
});

describe('profileTotal and valueShare', () => {
  it('sums positive scores and ignores negative or missing values', () => {
    expect(profileTotal({ a: 2, b: -3, c: 1 })).toBe(3);
    expect(profileTotal({})).toBe(0);
  });

  it('gives the share of the total as a rounded percentage', () => {
    expect(valueShare({ a: 2, b: 1 }, 'a')).toBe(67);
    expect(valueShare({ a: 2, b: 1 }, 'b')).toBe(33);
    expect(valueShare({ a: 2, b: 1 }, 'missing')).toBe(0);
    expect(valueShare({}, 'a')).toBe(0);
  });
});

describe('findScene', () => {
  it('finds a scene by id and returns undefined for unknown ids', () => {
    const scenes = [scene('start', [choice('c1', { a: 1 }), choice('c2', { b: 1 })]), scene('end', [])];
    expect(findScene(scenes, 'end')?.id).toBe('end');
    expect(findScene(scenes, 'nope')).toBeUndefined();
  });
});

describe('choiceTrail', () => {
  const scenes = [
    scene('a', [choice('c1', { a: 1 }, 'b'), choice('c2', { b: 1 })]),
    scene('b', [choice('c3', { a: 2 }), choice('c4', { b: 2 })]),
  ];

  it('resolves the recorded choice ids in the order they were taken', () => {
    const trail = choiceTrail(scenes, ['c2']);
    expect(trail.map((item) => item.id)).toEqual(['c2']);
    expect(choiceTrail(scenes, ['c1', 'c3']).map((item) => item.id)).toEqual(['c1', 'c3']);
  });

  it('skips unknown ids and handles an empty path', () => {
    expect(choiceTrail(scenes, ['c3', 'ghost', 'c1']).map((item) => item.id)).toEqual(['c3', 'c1']);
    expect(choiceTrail(scenes, [])).toEqual([]);
  });
});

describe('remainingChoices', () => {
  it('counts the longest chain of choices still ahead, including the current one', () => {
    const scenes = [
      scene('start', [choice('c1', { a: 1 }, 'mid'), choice('c2', { a: 1 })]),
      scene('mid', [choice('c3', { a: 1 }, 'end'), choice('c4', { a: 1 })]),
      scene('end', [choice('c5', { a: 1 }), choice('c6', { a: 1 })]),
    ];
    expect(remainingChoices(scenes, 'start')).toBe(3);
    expect(remainingChoices(scenes, 'mid')).toBe(2);
    expect(remainingChoices(scenes, 'end')).toBe(1);
  });

  it('picks the longest branch when choices lead to different depths', () => {
    const scenes = [
      scene('start', [choice('c1', { a: 1 }), choice('c2', { a: 1 }, 'long')]),
      scene('long', [choice('c3', { a: 1 }, 'end'), choice('c4', { a: 1 })]),
      scene('end', [choice('c5', { a: 1 }), choice('c6', { a: 1 })]),
    ];
    expect(remainingChoices(scenes, 'start')).toBe(3);
    expect(remainingChoices(scenes, 'long')).toBe(2);
  });

  it('does not loop forever when scenes link back to each other', () => {
    const scenes = [
      scene('a', [choice('c1', { a: 1 }, 'b'), choice('c2', { a: 1 })]),
      scene('b', [choice('c3', { a: 1 }, 'c'), choice('c4', { a: 1 })]),
      scene('c', [choice('c5', { a: 1 }, 'b'), choice('c6', { a: 1 })]),
    ];
    expect(remainingChoices(scenes, 'a')).toBe(3);
    expect(remainingChoices(scenes, 'b')).toBe(2);
    expect(remainingChoices(scenes, 'missing')).toBe(0);
  });
});
