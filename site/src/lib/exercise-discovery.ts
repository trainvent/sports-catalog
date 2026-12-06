import { configurationDiscoveryScope, type DiscoveryScope } from '../../../lib/model/discovery.ts';
import type { SiteData } from './catalog.ts';
import { regionOf } from './format.ts';
import { tunerData } from './tuner-data.ts';
import { indexEntry } from '../../../lib/export/build.ts';

const cache = new WeakMap<SiteData, Map<string, DiscoveryScope>>();

export function exerciseDiscoveryScope(data: SiteData, id: string): DiscoveryScope {
  const cached = cache.get(data)?.get(id);
  if (cached) return cached;
  const definition = data.catalog.compositions.find((definition) => definition.id === id);
  let scope: DiscoveryScope;
  if (definition) scope = configurationDiscoveryScope(tunerData(data, definition, 'en').discovery);
  else {
    const exercise = data.exercises.get(id)!;
    const variants = data.variantsByExercise.get(id) ?? [];
    const entry = indexEntry(exercise, variants, data.setups);
    const facets = entry.facets;
    scope = {
      facets: {
        equipment: facets.equipment, force: facets.force, level: facets.levels, execution: facets.executions,
        range: facets.ranges, grip: facets.grips, resistance: facets.resistance,
        muscle: [...new Set([...facets.primaryMuscles, ...facets.secondaryMuscles].map((id) => regionOf(data, id)).filter((id): id is string => id !== null))],
        review: [...new Set(variants.map((variant) => indexEntry(exercise, [variant], data.setups).reviewStatus))],
      },
      composition: {},
    };
  }
  if (!cache.has(data)) cache.set(data, new Map());
  cache.get(data)!.set(id, scope);
  return scope;
}
