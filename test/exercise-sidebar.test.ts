import { expect, it } from 'vitest';
import { siteData } from '../site/src/lib/catalog.ts';
import { exerciseDiscoveryScope } from '../site/src/lib/exercise-discovery.ts';
import { exerciseFilterScope } from '../site/src/lib/filter-options.ts';
import { emptyDiscovery, projectDiscoveryScope, scopedDiscovery } from '../lib/model/discovery.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';

const data = await siteData();

it('offers actual exercise choices rather than unknown classification buckets', () => {
  const scope = exerciseDiscoveryScope(data, 'pull-up');
  expect(scope.facets.execution).not.toContain('unknown');
  expect(scope.facets.pattern).not.toContain('unknown');
  expect(scope.facets.grip).not.toContain('described');
  expect(scope.facets.grip).toContain('composition:pull-up/grip/mixed');
});

it('removes withdrawn towel assistance from Pull-up filters and ignores a saved towel filter', () => {
  const scope = exerciseDiscoveryScope(data, 'pull-up');
  expect(scope.facets.equipment).not.toContain('towel');
  const state = emptyDiscovery();
  state.facets.equipment = ['towel'];
  expect(scopedDiscovery(state, scope).facets.equipment).toEqual([]);
  expect(state.facets.equipment).toEqual(['towel']);
});

it('hides fixed filter groups after removing classification states', () => {
  const scope = exerciseDiscoveryScope(data, 'pull-up');
  expect(scope.facets.pattern).toEqual([]);
  expect(scope.facets.execution).toEqual(expect.arrayContaining([
    'strict', 'explosive', 'composition:calisthenics/execution/archer', 'composition:calisthenics/execution/l-sit',
  ]));
  expect(exerciseFilterScope({ facets: { equipment: ['straight-bar'], level: ['unknown'], grip: ['overhand', 'underhand', 'described'] }, composition: { angle: ['level'] } })).toEqual({ facets: { equipment: [], level: [], grip: ['overhand', 'underhand'] }, composition: { angle: [] } });
});

it('uses the same useful choices when another filter narrows the exercise', () => {
  const definition = data.catalog.compositions.find((definition) => definition.id === 'pull-up')!;
  const state = emptyDiscovery();
  state.facets.equipment = ['assisted-pull-up-machine'];
  const available = exerciseFilterScope(projectDiscoveryScope(tunerData(data, definition, 'en').discovery, state));
  expect(available.facets.resistance).toEqual([]);
  expect(Object.values(available.facets).flat()).not.toContain('unknown');
});
