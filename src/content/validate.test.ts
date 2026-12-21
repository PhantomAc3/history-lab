import { describe, expect, it } from 'vitest';
import { validateDilemma, validateEra } from './validate';
import type { ContentIssue } from '../types';

function baseDilemma(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'test-dilemma',
    title: 'Test dilemma',
    subtitle: 'A test',
    eraLabel: 'Testing',
    setting: 'Somewhere in the past.',
    start: 'a',
    values: [
      { id: 'v1', label: 'One', description: 'First value.' },
      { id: 'v2', label: 'Two', description: 'Second value.' },
    ],
    scenes: [
      {
        id: 'a',
        situation: 'First scene.',
        choices: [
          { id: 'a1', text: 'Go to b', values: { v1: 2 }, next: 'b' },
          { id: 'a2', text: 'End here', values: { v2: 1 }, next: null },
        ],
      },
      {
        id: 'b',
        situation: 'Second scene.',
        choices: [
          { id: 'b1', text: 'End one way', values: { v2: 2 }, next: null },
          { id: 'b2', text: 'End another way', values: { v1: 1, v2: 1 }, next: null },
        ],
      },
    ],
    history: { heading: 'What happened', body: 'Real history here.' },
  };
}

function baseEra(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'test-era',
    title: 'Test Era',
    period: 'modern',
    range: { start: 1800, end: 1900 },
    summary: 'A test era.',
    topics: [{ id: 'topic-1', title: 'Topic One', summary: 'Summary.', readings: [], cards: [] }],
    events: [],
  };
}

describe('validateDilemma', () => {
  it('accepts a well-formed branching dilemma without issues', () => {
    const issues: ContentIssue[] = [];
    const dilemma = validateDilemma(baseDilemma(), 'd.json', issues);
    expect(issues).toEqual([]);
    expect(dilemma).not.toBeNull();
    expect(dilemma?.id).toBe('test-dilemma');
    expect(dilemma?.start).toBe('a');
    expect(dilemma?.scenes).toHaveLength(2);
    expect(dilemma?.scenes[0].choices[0]).toMatchObject({ id: 'a1', next: 'b', values: { v1: 2 } });
    expect(dilemma?.history).toEqual({ heading: 'What happened', body: 'Real history here.', sources: undefined });
  });

  it('defaults optional fields and clamps the estimated time', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    delete raw.eraLabel;
    delete raw.estimatedMinutes;
    const dilemma = validateDilemma(raw, 'd.json', issues);
    expect(dilemma).toMatchObject({ eraLabel: 'History', estimatedMinutes: 4 });
    expect(issues).toEqual([]);

    raw.estimatedMinutes = 999;
    expect(validateDilemma(raw, 'd.json', [])?.estimatedMinutes).toBe(30);
    raw.estimatedMinutes = 0;
    expect(validateDilemma(raw, 'd.json', [])?.estimatedMinutes).toBe(1);
  });

  it('rejects an unsupported schema version', () => {
    const issues: ContentIssue[] = [];
    const raw = { ...baseDilemma(), schemaVersion: 2 };
    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues[0].level).toBe('error');
    expect(issues[0].message).toMatch(/schemaVersion/);
  });

  it('requires a history heading and body', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    raw.history = { heading: 'Only a heading' };
    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues.some((issue) => issue.message.includes('history.heading'))).toBe(true);
  });

  it('requires at least two values', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    raw.values = [{ id: 'v1', label: 'One', description: 'Only one.' }];
    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues.some((issue) => issue.message.includes('at least 2 values'))).toBe(true);
  });

  it('requires start to name an existing scene', () => {
    const issues: ContentIssue[] = [];
    const raw = { ...baseDilemma(), start: 'missing' };
    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues.some((issue) => issue.message.includes('"start"'))).toBe(true);
  });

  it('turns dangling links and self-loops into endings with a warning', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    const scenes = raw.scenes as Array<{ id: string; choices: Array<Record<string, unknown>> }>;
    scenes[0].choices[0].next = 'ghost';
    scenes[1].choices[0].next = 'b'; // self-loop

    const dilemma = validateDilemma(raw, 'd.json', issues);
    expect(dilemma).not.toBeNull();
    expect(dilemma?.scenes[0].choices[0].next).toBeNull();
    expect(dilemma?.scenes[1].choices[0].next).toBeNull();
    const warning = issues.find((issue) => issue.level === 'warning');
    expect(warning?.message).toMatch(/2 choice links/);
    expect(issues.some((issue) => issue.level === 'error')).toBe(false);
  });

  it('drops a scene with fewer than two valid choices', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    const scenes = raw.scenes as Array<{ choices: Array<Record<string, unknown>> }>;
    scenes[1].choices = [scenes[1].choices[0]];

    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues.some((issue) => issue.message.includes('at least 2 valid choices'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('at least 2 valid scenes'))).toBe(true);
  });

  it('rejects a dilemma whose start can never reach an ending', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    const scenes = raw.scenes as Array<{ id: string; choices: Array<Record<string, unknown>> }>;
    // a only leads to b, and b only leads back to a.
    scenes[0].choices[0].next = 'b';
    scenes[0].choices[1].next = 'b';
    scenes[1].choices[0].next = 'a';
    scenes[1].choices[1].next = 'a';

    expect(validateDilemma(raw, 'd.json', issues)).toBeNull();
    expect(issues.some((issue) => issue.message.includes('No path from "start"'))).toBe(true);
  });

  it('ignores unknown value ids in a choice and warns about them', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    const scenes = raw.scenes as Array<{ choices: Array<Record<string, unknown>> }>;
    scenes[0].choices[1].values = { v1: 1, ghost: 5 };

    const dilemma = validateDilemma(raw, 'd.json', issues);
    expect(dilemma?.scenes[0].choices[1].values).toEqual({ v1: 1 });
    expect(issues.some((issue) => issue.level === 'warning' && issue.message.includes('"ghost"'))).toBe(true);
  });

  it('skips duplicate scene ids but keeps the first one', () => {
    const issues: ContentIssue[] = [];
    const raw = baseDilemma();
    const scenes = raw.scenes as Array<Record<string, unknown>>;
    scenes.push({
      id: 'b',
      situation: 'Duplicate of b.',
      choices: [
        { id: 'dup1', text: 'End', values: { v1: 1 }, next: null },
        { id: 'dup2', text: 'End too', values: { v2: 1 }, next: null },
      ],
    });

    const dilemma = validateDilemma(raw, 'd.json', issues);
    expect(dilemma?.scenes).toHaveLength(2);
    expect(dilemma?.scenes[1].situation).toBe('Second scene.');
    expect(issues.some((issue) => issue.message.includes('Duplicate scene id "b"'))).toBe(true);
  });
});

describe('validateEra insights', () => {
  it('keeps valid insights and trims their text', () => {
    const issues: ContentIssue[] = [];
    const raw = baseEra();
    raw.insights = [
      {
        id: 'i-1',
        topicId: 'topic-1',
        text: '  An idea worth keeping.  ',
        detail: '  More context. ',
        source: ' Reading: One ',
      },
    ];
    const era = validateEra(raw, 'era.json', issues);
    expect(issues).toEqual([]);
    expect(era?.insights).toEqual([
      {
        id: 'i-1',
        topicId: 'topic-1',
        text: 'An idea worth keeping.',
        detail: 'More context.',
        source: 'Reading: One',
      },
    ]);
  });

  it('drops insights with an unknown topic and malformed entries with warnings', () => {
    const issues: ContentIssue[] = [];
    const raw = baseEra();
    raw.insights = [
      { id: 'i-good', topicId: 'topic-1', text: 'Fine.' },
      { id: 'i-orphan', topicId: 'nowhere', text: 'Wrong topic.' },
      { id: 'i-blank', topicId: 'topic-1', text: '   ' },
      'not an object',
    ];
    const era = validateEra(raw, 'era.json', issues);
    expect(era?.insights?.map((insight) => insight.id)).toEqual(['i-good']);
    expect(issues.filter((issue) => issue.level === 'warning' && issue.message.includes('unknown topic "nowhere"'))).toHaveLength(1);
    expect(issues.filter((issue) => issue.level === 'error')).toHaveLength(2);
  });

  it('omits the insights field when none are valid', () => {
    const issues: ContentIssue[] = [];
    const raw = baseEra();
    raw.insights = [{ id: 'i-orphan', topicId: 'nowhere', text: 'Wrong topic.' }];
    const era = validateEra(raw, 'era.json', issues);
    expect(era).not.toBeNull();
    expect(era?.insights).toBeUndefined();
    expect(issues).toHaveLength(1);
  });

  it('skips duplicate insight ids inside one era', () => {
    const issues: ContentIssue[] = [];
    const raw = baseEra();
    raw.insights = [
      { id: 'i-dup', topicId: 'topic-1', text: 'First.' },
      { id: 'i-dup', topicId: 'topic-1', text: 'Second.' },
    ];
    const era = validateEra(raw, 'era.json', issues);
    expect(era?.insights).toEqual([{ id: 'i-dup', topicId: 'topic-1', text: 'First.' }]);
    expect(issues.some((issue) => issue.message.includes('Duplicate insight id "i-dup"'))).toBe(true);
  });
});
