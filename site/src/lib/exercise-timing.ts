import { movementProfile } from '../../../lib/model/movement.ts';
import type { SiteData } from './catalog.ts';
import { mapCategories } from './map-categories.ts';

const memberships = new WeakMap<SiteData, ReturnType<typeof mapCategories>['membership']>();
const continuousPatterns = new Set(['locomotion', 'carry', 'mobility', 'balance']);
const complexMovements = new Set([
  'clean', 'jerk', 'push-press', 'snatch', 'kettlebell-clean', 'kettlebell-jerk', 'kettlebell-snatch',
  'fedb-clean-and-press', 'fedb-one-arm-kettlebell-clean-and-jerk', 'fedb-one-arm-kettlebell-swings',
  'fedb-kettlebell-turkish-get-up-lunge-style', 'fedb-kettlebell-turkish-get-up-squat-style',
  'fedb-kettlebell-figure-8', 'fedb-kettlebell-pass-between-the-legs', 'fedb-battling-ropes',
  'fedb-air-bike', 'fedb-flutter-kicks', 'fedb-one-arm-medicine-ball-slam', 'fedb-wrist-roller',
]);

export function supplementalTiming(data: SiteData, id: string) {
  const exercise = data.exercises.get(id);
  const movement = movementProfile(id);
  if (exercise?.status !== 'active' || !movement) return null;
  if (movement.mode === 'static') return 'hold';
  // Configurable exercises declare their own phases, including sequences with none.
  if (data.catalog.compositions.some(definition => definition.id === id)) return null;
  if (continuousPatterns.has(movement.primary) || complexMovements.has(id)) return null;
  if (!memberships.has(data)) memberships.set(data, mapCategories(data, 'en').membership);
  const categories = memberships.get(data)!(id, exercise.tags);
  return categories.includes('gym') || categories.includes('powerlifting') ? 'tempo' : null;
}
