/** Helpers for the story-of-the-day and dilemma-of-the-day rotations. */

import { todayISO } from './date';
import type { Dilemma, ReadingRef } from '../types';

/** Whole days since 1970-01-01 for a local ISO date (DST-safe: uses UTC parts only). */
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Deterministic index for a given day, so every device shows the same pick. */
export function dailyIndex(length: number, iso: string, offset = 0): number {
  if (length <= 0) return -1;
  const n = dayNumber(iso) + offset;
  return ((n % length) + length) % length;
}

export function storyOfTheDay(refs: ReadingRef[], today: string = todayISO()): ReadingRef | null {
  const index = dailyIndex(refs.length, today);
  return index < 0 ? null : refs[index];
}

export function dilemmaOfTheDay(dilemmas: Dilemma[], today: string = todayISO()): Dilemma | null {
  const index = dailyIndex(dilemmas.length, today);
  return index < 0 ? null : dilemmas[index];
}

/** Length of the next day's pick (used for "tomorrow rotates to …" hints). */
export function nextDailyIndex(length: number, today: string): number {
  if (length <= 0) return -1;
  return (dailyIndex(length, today) + 1) % length;
}

export function wordCount(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

/** Rough reading time at ~200 words per minute, never below one minute. */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(wordCount(body) / 200));
}
