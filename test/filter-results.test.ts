import { expect, it } from 'vitest';
import { emptyDiscovery } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { exerciseDiscovery } from '../site/src/lib/exercise-discovery.ts';
import { availableExerciseDiscovery, matchesExerciseDiscovery } from '../site/src/lib/discovery-results.ts';

const data = await siteData();

it('matches all home filters within one possible configuration', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['none'];
  state.composition['body-angle'] = 'feet-elevated';
  const model = exerciseDiscovery(data, 'push-up');
  expect(matchesExerciseDiscovery(model, state)).toBe(false);
  state.facets.equipment = ['weight-bench'];
  expect(matchesExerciseDiscovery(model, state)).toBe(true);
});

it('matches equipment and resistance within one legacy variant setup', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['assisted-pull-up-machine'];
  state.facets.resistance = ['weighted-vest:resisting'];
  const model = exerciseDiscovery(data, 'pull-up');
  expect(matchesExerciseDiscovery(model, state)).toBe(false);
  state.facets.equipment = ['weighted-vest'];
  expect(matchesExerciseDiscovery(model, state)).toBe(true);
});

it('hides unavailable sidebar alternatives without mutating selected filters', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['assisted-pull-up-machine'];
  const model = exerciseDiscovery(data, 'pull-up');
  expect(availableExerciseDiscovery(model, state).facets.resistance).toEqual(['assisted-pull-up-machine:assisting']);
  expect(state.facets.equipment).toEqual(['assisted-pull-up-machine']);
});

it('does not advertise unsupported custom filters on another exercise family', () => {
  const state = emptyDiscovery();
  state.composition['body-angle'] = 'feet-elevated';
  const model = exerciseDiscovery(data, 'muscle-up');
  expect(matchesExerciseDiscovery(model, state)).toBe(false);
  expect(Object.values(availableExerciseDiscovery(model, state).facets).flat()).toEqual([]);
});
