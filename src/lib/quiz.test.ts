import { describe, expect, it } from 'vitest';
import { isShortAnswerCorrect, normalizeAnswer } from './quiz';
import type { QuizItem } from '../types';

const shortItem: QuizItem = {
  id: 'q1',
  type: 'short',
  prompt: 'Name a Mesopotamian writing system.',
  acceptedAnswers: ['cuneiform', 'wedge writing'],
};

const mcqItem: QuizItem = {
  id: 'q2',
  type: 'mcq',
  prompt: 'Pick one',
  options: ['a', 'b'],
  answerIndex: 0,
};

describe('normalizeAnswer', () => {
  it('ignores case, punctuation and extra whitespace', () => {
    expect(normalizeAnswer('  Mohenjo-Daro! ')).toBe('mohenjo daro');
  });

  it('strips accents', () => {
    expect(normalizeAnswer('Café')).toBe('cafe');
  });
});

describe('isShortAnswerCorrect', () => {
  it('accepts any normalised match', () => {
    expect(isShortAnswerCorrect(shortItem, 'Cuneiform')).toBe(true);
    expect(isShortAnswerCorrect(shortItem, 'wedge-writing')).toBe(true);
  });

  it('rejects wrong or empty answers', () => {
    expect(isShortAnswerCorrect(shortItem, 'hieroglyphs')).toBe(false);
    expect(isShortAnswerCorrect(shortItem, '   ')).toBe(false);
  });

  it('never grades multiple-choice items', () => {
    expect(isShortAnswerCorrect(mcqItem, 'a')).toBe(false);
  });
});
