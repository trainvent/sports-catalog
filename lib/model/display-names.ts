import type { LocalizedText } from './types.ts';

const PAIR_NAMES: Record<string, LocalizedText> = {
  'squat-bodyweight|support-assisted': { en: 'Assisted squat' },
  'split-squat-rear-foot-elevated|weight-bench': { en: 'Bulgarian split squat' },
  'fedb-single-leg-high-box-squat|box': { en: 'Single-leg box step-up' },
  'shrimp-squat-advanced|weighted-vest': { en: 'Advanced shrimp squat with weighted vest' },
  'glute-ham-raise-natural|ground-level-bar-band-assisted': { en: 'Glute-ham raise (band-assisted)', de: 'Glute-ham raise (Band)' },
  'pistol-squat|no-equipment': { en: 'Pistol squat', de: 'Pistol Squat' },
  'pistol-squat|support-assisted': { en: 'Pistol squat with support', de: 'Pistol Squat mit Halt' },
  'pistol-squat|counterweight': { en: 'Pistol squat with counterweight', de: 'Pistol Squat mit Gegengewicht' },
  'pistol-squat|smith-machine': { en: 'Pistol squat (Smith machine)', de: 'Pistol Squat (Smith-Maschine)' },
  'pistol-squat-to-box|box': { en: 'Pistol squat to a box', de: 'Pistol Squat auf eine Box' },
  'pistol-squat-to-box|box-counterweight': { en: 'Pistol squat to a box with counterweight', de: 'Pistol Squat auf eine Box mit Gegengewicht' },
};

/** Use the performed setup in the title when the apparatus itself is unspecified. */
export const pairDisplayName = (key: string, fallback: LocalizedText): LocalizedText => PAIR_NAMES[key] ?? fallback;
