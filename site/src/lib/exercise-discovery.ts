import { configurationDiscoveryScope, emptyDiscovery, type DiscoveryScope } from '../../../lib/model/discovery.ts';
import type { SiteData } from './catalog.ts';
import { patternFacet } from '../../../lib/model/movement.ts';
import { regionOf } from './format.ts';
import { tunerData } from './tuner-data.ts';
import { indexEntry } from '../../../lib/export/build.ts';
import { searchText } from './browse.ts';
import { availableExerciseDiscovery, prepareExerciseDiscovery, type ExerciseDiscovery } from './discovery-results.ts';
import { exerciseFilterScope } from './filter-options.ts';

const cache = new WeakMap<SiteData, Map<string, DiscoveryScope>>();
const models = new WeakMap<SiteData, Map<string, ExerciseDiscovery>>();

export function exerciseDiscovery(data: SiteData, id: string): ExerciseDiscovery {
  const cached = models.get(data)?.get(id);
  if (cached) return cached;
  const definition = data.catalog.compositions.find((definition) => definition.id === id);
  const exercise = data.exercises.get(id)!;
  const model = prepareExerciseDiscovery(definition ? { composition: tunerData(data, definition, 'en').discovery } : {
    candidates: (data.variantsByExercise.get(id) ?? []).filter((variant) => variant.status === 'active').flatMap((variant) => variant.setups.map((pair) => {
      const entry = indexEntry(exercise, [{ ...variant, setups: [pair] }], data.setups);
      const facets = entry.facets;
      return {
        variantId: variant.id,
        text: searchText(data, entry),
        facets: {
          equipment: facets.equipment, pattern: patternFacet(id), level: facets.levels, execution: facets.executions,
          range: facets.ranges, grip: facets.grips, resistance: facets.resistance,
          muscle: [...new Set([...facets.primaryMuscles, ...facets.secondaryMuscles].map((id) => regionOf(data, id)).filter((id): id is string => id !== null))],
          review: [exercise.reviewStatus === 'reviewed' && variant.reviewStatus === 'reviewed' && pair.reviewStatus === 'reviewed' ? 'reviewed' : 'unreviewed'],
        },
      };
    })),
  });
  if (!models.has(data)) models.set(data, new Map());
  models.get(data)!.set(id, model);
  return model;
}

export function exerciseDiscoveryScope(data: SiteData, id: string): DiscoveryScope {
  const cached = cache.get(data)?.get(id);
  if (cached) return cached;
  const definition = data.catalog.compositions.find((definition) => definition.id === id);
  let scope: DiscoveryScope;
  if (definition) scope = configurationDiscoveryScope(tunerData(data, definition, 'en').discovery);
  else scope = availableExerciseDiscovery(exerciseDiscovery(data, id), emptyDiscovery());
  scope = exerciseFilterScope(scope);
  if (!cache.has(data)) cache.set(data, new Map());
  cache.get(data)!.set(id, scope);
  return scope;
}
