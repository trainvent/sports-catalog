import { expect, it } from 'vitest';
import { emptyDiscovery } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { exerciseDiscovery } from '../site/src/lib/exercise-discovery.ts';
import { matchesExerciseDiscovery } from '../site/src/lib/discovery-results.ts';
import { mapPrototype } from '../site/src/lib/map-prototype.ts';
import { defaultSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { resolveMetadata } from '../lib/model/resolve.ts';

const data = await siteData();
const WIDTH_IMPORT = 'fedb-pushups-close-and-wide-hand-positions';

it('keeps hand-spacing options under Push-up and retains the original combined import', () => {
  expect(data.exercises.get(WIDTH_IMPORT)).toMatchObject({ status: 'deprecated', replacedBy: ['push-up'] });
  expect(data.variants.get(WIDTH_IMPORT)).toMatchObject({ status: 'deprecated', replacedBy: ['push-up-close', 'push-up-wide'] });
  expect(data.variants.get(WIDTH_IMPORT)!.instructions!.en).toHaveLength(4);
  for (const id of ['push-up-close', 'push-up-wide']) expect(data.variants.get(id)).toMatchObject({ status: 'active', exerciseId: 'push-up' });
});

it('finds Push-up using the retired combined hand-spacing name', () => {
  const state = emptyDiscovery();
  state.q = data.exercises.get(WIDTH_IMPORT)!.name.en;
  expect(matchesExerciseDiscovery(exerciseDiscovery(data, 'push-up'), state)).toBe(true);
});

it('keeps Mike Tyson separate and groups Chin-up and High pull variants under Pull-up', () => {
  expect(data.exercises.get('chin-up')).toMatchObject({ status: 'deprecated', replacedBy: ['pull-up'] });
  expect(data.exercises.get('mike-tyson-push-up')!.status).toBe('active');
  expect(data.variants.get('chin-up')!.exerciseId).toBe('pull-up');
  expect(data.variants.get('high-pull')!.exerciseId).toBe('pull-up');
});

it('derives overlapping Calisthenics and Streetlifting membership from native tags', () => {
  const graph = mapPrototype(data, 'en');
  const streetlifting = graph.nodes.filter((node) => node.categories.includes('streetlifting')).map((node) => node.id);
  expect(streetlifting.sort()).toEqual(['dip', 'muscle-up', 'pull-up', 'squat']);
  expect(graph.nodes.find((node) => node.id === 'push-up')!.categories).toEqual(['calisthenics', 'gym', 'plyometrics']);
  expect(graph.nodes.find((node) => node.id === 'mike-tyson-push-up')!.categories).toEqual(['calisthenics']);
  expect(graph.nodes.some((node) => node.id.startsWith('variant:'))).toBe(false);
});

it('keeps new weighted setups under the existing movement identities and preserves unknown facts', () => {
  for (const [variantId, setupId] of [
    ['chin-up', 'straight-bar-dip-belt'], ['dip-upright', 'parallel-bars-dip-belt'],
    ['muscle-up-strict-overhand', 'straight-bar-dip-belt'], ['muscle-up-strict-false-grip', 'gymnastic-rings-dip-belt'],
    ['squat-back', 'barbell-squat-rack'],
  ]) {
    const variant = data.variants.get(variantId!)!;
    const pair = variant.setups.find((pair) => pair.setupId === setupId)!;
    expect(pair.reviewStatus, variantId).toBe('unreviewed');
    const facts = resolveMetadata(data.exercises.get(variant.exerciseId)!, variant, pair);
    expect(facts.level.value, variantId).toBe('unknown');
    expect(facts.primaryMuscles.value, variantId).toBe('unknown');
    expect(facts.balance.value, variantId).toBeNull();
    expect(pair.sources?.[0]?.source, variantId).toBe('usasl-rules-2026');
  }
});

it('offers belt resistance through the existing Muscle-up controls without creating weighted exercises', () => {
  const definition = data.catalog.compositions.find((definition) => definition.id === 'muscle-up')!;
  const selected = { ...defaultSelections(definition), resistance: 'dip-belt' };
  const resolved = resolveConfiguration(definition, selected);
  expect(resolved.permitted).toBe(true);
  expect(resolved.evidence).toContainEqual(expect.objectContaining({ variantId: 'muscle-up-strict-overhand', setupId: 'straight-bar-dip-belt' }));
  expect(data.catalog.exercises.some((exercise) => exercise.status === 'active' && exercise.id === 'weighted-muscle-up')).toBe(false);
});

it('keeps Bench dip separate from Dip and groups its added weight as a setup', () => {
  expect(data.exercises.get('fedb-bench-dips')).toMatchObject({ status: 'active', tags: ['calisthenics'] });
  expect(data.exercises.get('fedb-weighted-bench-dip')).toMatchObject({ status: 'deprecated', replacedBy: ['fedb-bench-dips'] });
  expect(data.variants.get('fedb-weighted-bench-dip')).toMatchObject({ status: 'deprecated', replacedBy: ['fedb-bench-dips'] });
  const bench = data.variants.get('fedb-bench-dips')!;
  expect(bench.exerciseId).toBe('fedb-bench-dips');
  const weighted = bench.setups.find((pair) => pair.setupId === 'two-weight-benches-weight-plate')!;
  expect(weighted.level).toBe('intermediate');
  expect(weighted.sources![0]!.note).toContain('source disagreement is unresolved');
  expect(data.variants.get('fedb-weighted-bench-dip')!.instructions!.en![1]).toContain('dumbbell');
  expect(mapPrototype(data, 'en').nodes.some((node) => node.id === 'fedb-bench-dips')).toBe(true);
  expect(mapPrototype(data, 'en').nodes.some((node) => node.id === 'fedb-weighted-bench-dip')).toBe(false);
});

it('groups mapped exercises and active variants without duplicating exercise dots', () => {
  const graph = mapPrototype(data, 'de');
  const members = (category: typeof graph.categories[number]['id']) =>
    graph.nodes.filter(node => node.categories.includes(category)).map(node => node.id);
  expect(graph.categories).toHaveLength(10);
  expect(graph.nodes.every(node => node.categories.length > 0)).toBe(true);
  for (const node of graph.nodes) expect(new Set(node.categories).size).toBe(node.categories.length);
  expect(members('gym')).toContain('biceps-curl');
  expect(members('powerlifting')).toEqual(expect.arrayContaining(['squat', 'bench-press', 'deadlift', 'floor-press']));
  expect(members('weightlifting')).toEqual(expect.arrayContaining(['snatch', 'clean-and-jerk', 'clean']));
  expect(members('strongman')).toContain('fedb-atlas-stones');
  expect(members('cardio')).toContain('fedb-bicycling');
  expect(members('plyometrics')).toContain('box-jump');
  expect(members('stretching')).toContain('wrist-shoulder-stretch-routine');
  expect(members('gym')).not.toContain('fedb-atlas-stones');
  expect(members('powerlifting')).not.toContain('biceps-curl');
  expect(graph.nodes.filter(node => node.id === 'squat')).toHaveLength(1);
  expect(graph.nodes.filter(node => node.kind === 'Position').every(n => n.categories.join() === 'yoga')).toBe(true);
});
