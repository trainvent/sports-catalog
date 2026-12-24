import type { Level } from '../../../lib/model/types.ts';

// Editorial examples for ADR 0007. They describe the map, not usage statistics.
const anchors = new Set([
  'push-up', 'pull-up', 'squat', 'deadlift', 'lunge', 'biceps-curl',
  'fedb-plank', 'fedb-farmers-walk', 'fedb-arm-circles', 'russian-twist',
  'fedb-bicycling', 'wall-handstand',
]);
const familiar = new Set([
  'bench-press', 'overhead-press', 'dip', 'chest-press', 'lat-pulldown',
  'bent-over-row', 'seated-row', 'inverted-row', 'leg-press', 'box-jump',
  'split-squat', 'fedb-dumbbell-step-ups', 'glute-bridge', 'back-extension',
  'crunch', 'sit-up', 'leg-raise', 'fedb-mountain-climbers', 'fedb-dead-bug',
  'fedb-side-bridge', 'calf-raise', 'lateral-raise', 'hammer-curl', 'chest-fly',
  'hamstring-curl', 'leg-extension', 'triceps-pushdown', 'shrug', 'bear-crawl',
  'fedb-rope-jumping', 'fedb-running-treadmill', 'fedb-walking-treadmill',
  'fedb-rowing-stationary', 'fedb-bicycling-stationary', 'fedb-elliptical-trainer',
  'fedb-standing-cable-wood-chop', 'fedb-torso-rotation', 'fedb-balance-board',
  'fedb-shoulder-stretch', 'fedb-quad-stretch', 'fedb-hamstring-stretch',
  'fedb-triceps-stretch', 'fedb-ankle-circles', 'fedb-cat-stretch',
  'fedb-standing-toe-touches', 'fedb-wrist-circles', 'fedb-childs-pose',
  'position:high-plank', 'position:childs-pose', 'position:downward-dog',
  'position:cobra', 'position:tabletop',
]);
const specialised = new Set([
  'scapular-pull-up', 'handstand-push-up', 'handstand-walk', 'inverted-ring-pike',
  'pistol-squat', 'depth-jump', 'kettlebell-jerk', 'jm-press', 'zottman-curl',
  'fedb-gironda-sternum-chins', 'fedb-gorilla-chin-crunch', 'fedb-london-bridges',
  'fedb-circus-bell', 'fedb-clock-push-up', 'fedb-keg-load', 'fedb-atlas-stones',
  'fedb-conans-wheel', 'fedb-bear-crawl-sled-drags', 'fedb-linear-3-part-start-technique',
  'fedb-kettlebell-turkish-get-up-squat-style', 'fedb-kettlebell-turkish-get-up-lunge-style',
]);
const drills = new Set(['mike-tyson-push-up', 'muscle-up-transition']);
const levels = { beginner: 0, intermediate: 1, expert: 2 };
const tiers = { anchor: 0, familiar: 1, standard: 2, specialised: 3, drill: 4 };
export type MapSort = 'specialisation' | 'difficulty';
export interface MapOrder {
  specialisation: number;
  difficulty: number | null;
  popularity: number | null;
  professionalUsage: number | null;
}

function tier(id: string) {
  if (anchors.has(id)) return tiers.anchor;
  if (familiar.has(id)) return tiers.familiar;
  if (drills.has(id)) return tiers.drill;
  if (specialised.has(id) || id.endsWith('-smr')) return tiers.specialised;
  return tiers.standard;
}

export function mapOrder(id: string, variants: readonly { level: Level }[]): MapOrder {
  const known = variants.flatMap(({ level }) => level === 'unknown' ? [] : [levels[level]]);
  return {
    specialisation: tier(id),
    difficulty: known.length ? Math.min(...known) : null,
    popularity: null,
    professionalUsage: null,
  };
}

export function compareOrder(a: MapOrder, b: MapOrder, sort: MapSort) {
  const specialisation = a.specialisation - b.specialisation;
  const difficulty = (a.difficulty ?? levels.intermediate) - (b.difficulty ?? levels.intermediate);
  return sort === 'difficulty' ? difficulty || specialisation : specialisation || difficulty;
}
