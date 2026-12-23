import profiles from '../../data/movement-patterns.json' with { type: 'json' };

export const patternHeader = { en: 'Movement pattern', de: 'Bewegungsmuster' };
export const secondaryHeader = { en: 'Secondary patterns', de: 'Weitere Muster' };
export const modeHeader = { en: 'Movement mode', de: 'Ausführungsart' };
export const modeLabels = {
  static: { en: 'Static', de: 'Statisch' },
  dynamic: { en: 'Dynamic', de: 'Dynamisch' },
};
export const movementLabels = {
  squat: { en: 'Squat', de: 'Kniebeuge' },
  lunge: { en: 'Lunge', de: 'Ausfallschritt' },
  hinge: { en: 'Hinge', de: 'Hüftbeuge' },
  push: { en: 'Push', de: 'Drücken' },
  pull: { en: 'Pull', de: 'Ziehen' },
  core: { en: 'Core', de: 'Rumpf' },
  locomotion: { en: 'Locomotion', de: 'Fortbewegung' },
  carry: { en: 'Carry', de: 'Tragen' },
  rotation: { en: 'Rotation', de: 'Rotation' },
  balance: { en: 'Balance', de: 'Gleichgewicht' },
  mobility: { en: 'Mobility', de: 'Beweglichkeit' },
  isolation: { en: 'Isolation', de: 'Isolation' },
};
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
