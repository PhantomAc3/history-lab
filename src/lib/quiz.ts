import type { QuizItem } from '../types';

/** Lowercase, strip accents and punctuation, collapse whitespace. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** True when the typed answer matches any accepted answer after normalisation. */
export function isShortAnswerCorrect(item: QuizItem, given: string): boolean {
  if (item.type !== 'short') return false;
  const normalized = normalizeAnswer(given);
  if (!normalized) return false;
  return item.acceptedAnswers.some((accepted) => normalizeAnswer(accepted) === normalized);
}
