import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { auditWorkbookInventory, resolveWorkbookConfiguration, resolveWorkbookPair, type WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { defaultSelections } from '../lib/model/composition.ts';

const catalog = JSON.parse(await readFile('releases/0.4.0/catalog.json', 'utf8')) as WorkbookCatalog;

it('keeps the original Muscle-up selection keys when reading a released catalogue', () => {
  const definition = catalog.compositions!.find(entry => entry.id === 'muscle-up')!;
  const result = resolveWorkbookConfiguration(catalog, definition.id, defaultSelections(definition));
  expect(result).toMatchObject({ status: 'resolved', row: { variantId: 'muscle-up-strict-overhand' } });
  if (result.status !== 'resolved') throw new Error('Expected the original bar preset');
  expect(result.key).toContain('grip=overhand');
  expect(result.key).not.toContain('hand-direction');
});

it('preserves an unknown movement unit alongside reviewed zero load sensitivity', () => {
  const result = resolveWorkbookPair(catalog, { variantId: 'mike-tyson-push-up', setupId: 'no-equipment' });
  expect(result.status).toBe('resolved');
  if (result.status !== 'resolved') throw new Error('Expected resolved pair');
  expect(result.row).toMatchObject({ unit: 'unknown', countBasis: 'unknown', planning: { defaultDifficulty: 4, weightFactor: 0, weightFactorProvenance: { kind: 'sports-reviewed' } } });
  expect(result.row.gaps).toContainEqual({ field: 'unit', state: 'unknown' });
  expect(result.row.gaps.some((gap) => gap.field === 'weightFactor')).toBe(false);
});

it('uses exact load conventions and exported assumption provenance without filling missing factors', () => {
  const result = resolveWorkbookPair(catalog, { variantId: 'double-kettlebell-snatch', setupId: 'two-kettlebells' });
  expect(result.status).toBe('resolved');
  if (result.status !== 'resolved') throw new Error('Expected resolved pair');
  expect(result.row).toMatchObject({ exerciseId: 'kettlebell-snatch', unit: 'reps', countBasis: 'bilateral', loadConvention: 'combined-pair', planning: { defaultDifficulty: 9, difficultyProvenance: { kind: 'level-mapping', mappingVersion: '1' }, weightFactor: null } });
  expect(result.row.sources.variant[0]?.sourceId).toBe('Double_Kettlebell_Snatch');
});

it('does not silently follow retired IDs, change case or use unsupported apparatus', () => {
  expect(resolveWorkbookPair(catalog, { variantId: 'chin-up-one-arm', setupId: 'straight-bar-towel-assisted' })).toMatchObject({ status: 'invalid', issues: [{ code: 'deprecated_variant', replacements: ['chin-up'] }] });
  expect(resolveWorkbookPair(catalog, { variantId: 'Pull-Up', setupId: 'straight-bar' })).toMatchObject({ status: 'invalid', issues: [{ code: 'missing_variant' }] });
  expect(resolveWorkbookPair(catalog, { variantId: 'mike-tyson-push-up', setupId: 'two-kettlebells' })).toMatchObject({ status: 'invalid', issues: [{ code: 'unsupported_setup' }] });
});

it('keeps explicit empty muscle lists distinct from unknown metadata and flags missing translations', () => {
  const copy = structuredClone(catalog);
  const variant = copy.variants.find((entry) => entry.id === 'mike-tyson-push-up')!;
  delete variant.name.de;
  variant.setups[0]!.resolved.primaryMuscles = { value: [], origin: 'pair' };
  const result = resolveWorkbookPair(copy, { variantId: variant.id, setupId: 'no-equipment' }, 'de');
  if (result.status !== 'resolved') throw new Error('Expected resolved pair');
  expect(result.row.metadata.primaryMuscles).toEqual({ value: [], origin: 'pair' });
  expect(result.row.gaps.some((gap) => gap.field === 'primaryMuscles')).toBe(false);
  expect(result.row.gaps).toContainEqual({ field: 'name.de', state: 'untranslated' });
});

it('returns no borrowed source facts for permitted combinations without an exact preset', () => {
  const definition = catalog.compositions!.find((entry) => entry.id === 'handstand-push-up')!;
  const selected = { ...defaultSelections(definition), 'foot-support': 'none' };
  const result = resolveWorkbookConfiguration(catalog, definition.id, selected);
  expect(result).toMatchObject({ status: 'unverified', exerciseId: definition.id, selections: { 'foot-support': 'none' } });
  expect(result).not.toHaveProperty('row');
  expect(resolveWorkbookConfiguration(catalog, definition.id, defaultSelections(definition))).toMatchObject({ status: 'resolved', row: { variantId: 'handstand-push-up-wall', setupId: 'wall' } });
});

it('reports ambiguous evidence rather than selecting the first source preset', () => {
  const copy = structuredClone(catalog);
  const definition = copy.compositions!.find((entry) => entry.id === 'handstand-push-up')!;
  definition.presets.push({ ...definition.presets[0]!, variantId: 'handstand-push-up-wall-deeper', setupId: 'wall-hand-support-blocks' });
  expect(resolveWorkbookConfiguration(copy, definition.id, defaultSelections(definition))).toMatchObject({ status: 'invalid', issues: [{ code: 'ambiguous_evidence' }] });
});

it('distinguishes known inventory identities, review decisions and repeated composite stations', () => {
  const pair = { variantId: 'pull-up', setupId: 'straight-bar' };
  const copy = structuredClone(catalog);
  copy.composites![0]!.stations.push({ ...copy.composites![0]!.stations[0]! });
  const rows = auditWorkbookInventory(copy, [
    { sportsId: 'exact', name: 'Exact', status: 'mapped', targets: [pair] },
    { sportsId: 'review', name: 'Review', status: 'flagged', targets: [pair] },
    { sportsId: 'ambiguous', name: 'Ambiguous', status: 'mapped', targets: [pair, { variantId: 'pull-up', setupId: 'straight-bar-band-assisted' }] },
    { sportsId: 'composite', name: 'Composite', status: 'mapped', targets: [], composite: copy.composites![0]!.id },
  ]);
  expect(rows.map((row) => row.status)).toEqual(['resolved', 'needs-review', 'ambiguous', 'composite']);
  expect(rows[3]!.candidates).toHaveLength(copy.composites![0]!.stations.length);
});
