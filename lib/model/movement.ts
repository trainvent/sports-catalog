import profiles from '../../data/movement-patterns.json' with { type: 'json' };

import { movementLabels, modeLabels } from './movement-labels.ts';
export * from './movement-labels.ts';
type Pattern = keyof typeof movementLabels;
export interface MovementProfile {
  primary: Pattern;
  secondary: Pattern[];
  mode: keyof typeof modeLabels;
}
const byExercise = new Map<string, MovementProfile>();
for (const [id, profile] of Object.entries(profiles)) {
  const keys = [profile.primary, ...profile.secondary];
  if (!Object.hasOwn(modeLabels, profile.mode) || keys.some(k => !Object.hasOwn(movementLabels, k))
    || new Set(keys).size !== keys.length) throw new Error('Invalid movement profile for ' + id);
  byExercise.set(id, profile as MovementProfile);
}
export function movementProfile(id: string) {
  return byExercise.get(id);
}

export function patternFacet(id: string): Pattern[] {
  const profile = movementProfile(id);
  return profile ? [profile.primary] : [];
}
