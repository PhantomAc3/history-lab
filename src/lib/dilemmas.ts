/** Helpers for branching dilemmas: value scoring, dominance and choice trails. */

import type { DilemmaChoice, DilemmaScene, DilemmaValue } from '../types';

/** Add one choice's value weights to a profile (pure — returns a new object). */
export function addChoiceToProfile(
  profile: Record<string, number>,
  choice: DilemmaChoice,
): Record<string, number> {
  const next: Record<string, number> = { ...profile };
  for (const [valueId, score] of Object.entries(choice.values)) {
    next[valueId] = (next[valueId] ?? 0) + score;
  }
  return next;
}

/**
 * Values tied for the highest score, in the order the dilemma defines them.
 * Returns an empty array when nothing has been scored yet.
 */
export function dominantValues(
  values: DilemmaValue[],
  profile: Record<string, number>,
): DilemmaValue[] {
  const scores = values.map((value) => profile[value.id] ?? 0);
  const max = scores.reduce((best, score) => Math.max(best, score), 0);
  if (max <= 0) return [];
  return values.filter((value) => (profile[value.id] ?? 0) === max);
}

export function profileTotal(profile: Record<string, number>): number {
  return Object.values(profile).reduce((sum, score) => sum + Math.max(0, score), 0);
}

/** Share of the total score for one value, 0–100. */
export function valueShare(profile: Record<string, number>, valueId: string): number {
  const total = profileTotal(profile);
  if (total <= 0) return 0;
  return Math.round(((profile[valueId] ?? 0) / total) * 100);
}

export function findScene(scenes: DilemmaScene[], id: string): DilemmaScene | undefined {
  return scenes.find((scene) => scene.id === id);
}

/** Longest number of choices still ahead from a scene (used for progress labels). */
export function remainingChoices(
  scenes: DilemmaScene[],
  sceneId: string,
  visiting: Set<string> = new Set(),
): number {
  if (visiting.has(sceneId)) return 0;
  const scene = findScene(scenes, sceneId);
  if (!scene) return 0;
  const nextVisiting = new Set(visiting);
  nextVisiting.add(sceneId);
  let best = 0;
  for (const choice of scene.choices) {
    const ahead = choice.next ? remainingChoices(scenes, choice.next, nextVisiting) : 0;
    best = Math.max(best, 1 + ahead);
  }
  return best;
}

/** The actual choices taken, in order, resolved from the recorded choice ids. */
export function choiceTrail(scenes: DilemmaScene[], path: string[]): DilemmaChoice[] {
  const byId = new Map<string, DilemmaChoice>();
  for (const scene of scenes) {
    for (const choice of scene.choices) byId.set(choice.id, choice);
  }
  return path
    .map((choiceId) => byId.get(choiceId))
    .filter((choice): choice is DilemmaChoice => choice !== undefined);
}
