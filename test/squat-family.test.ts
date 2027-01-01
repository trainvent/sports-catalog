import { expect, it } from 'vitest';
import { DATA_RELEASE } from '../lib/config.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { buildExport } from '../lib/export/build.ts';
import { defaultSelections, readSelections, resolveConfiguration, type Selections } from '../lib/model/composition.ts';
import { emptyDiscovery } from '../lib/model/discovery.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { generateWorkbook } from '../lib/workbook/generate.ts';
import { XlsxPackage } from '../lib/workbook/xlsx/package.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { matchingPresetQuery, matchesExerciseDiscovery } from '../site/src/lib/discovery-results.ts';
import { mapPrototype } from '../site/src/lib/map-prototype.ts';
import { exerciseDiscovery } from '../site/src/lib/exercise-discovery.ts';
import { splitStance, splitStanceMemory, splitStances } from '../site/src/lib/split-stance.ts';
import { selectedTunerOption, visibleTunerOptions } from '../site/src/lib/tuner-controls.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { SQUAT_UI } from '../site/src/lib/tuner-ui.ts';
import { isCatalogueEntry, matchingSquats, movedSquatPreset, readSquat, squatQuery, squatSummary, squatVariations } from '../site/src/lib/squat-family.ts';

const stepUp = 'fedb-single-leg-high-box-squat';
const data = await siteData();
const catalog = JSON.parse(buildExport(data.catalog, DATA_RELEASE).catalog) as WorkbookCatalog;
const definition = (id: string) => data.catalog.compositions.find(entry => entry.id === id)!;
const models = Object.fromEntries(squatVariations.map(({ id }) => [id, exerciseDiscovery(data, id)]));
const configure = (id: string, values: Selections = {}) => ({ ...defaultSelections(definition(id)), ...values });

it('distinguishes stance from single-leg technique without changing export IDs', () => {
  const choices = [
    ['both', 'parallel', 'squat'], ['both', 'split', 'split-squat'],
    ['one', 'pistol', 'pistol-squat'], ['one', 'shrimp', 'shrimp-squat'], ['one', 'step-up', stepUp],
  ] as const;
  for (const [legs, form, id] of choices) {
    const query = new URLSearchParams(squatQuery(id, 'filter-q=test'));
    expect(query.get('filter-q')).toBe('test');
    expect(readSquat(query)).toEqual({ id, legs, form });
    expect(readSquat(new URLSearchParams(), id)).toEqual({ id, legs, form });
    expect(readSelections(definition(id), query)).toEqual(defaultSelections(definition(id)));
  }
  expect(readSquat(new URLSearchParams('legs=one&form=split')).id).toBe('pistol-squat');
  expect(readSquat(new URLSearchParams('legs=both&form=shrimp')).id).toBe('squat');
  expect(squatSummary(squatVariations, 'de')).toBe('Beidbeinig · Einbeinig');
  for (const q of ['single leg squat', 'einbeinig knieBeuge']) {
    expect(matchingSquats(models, { ...emptyDiscovery(), q }).map(option => option.id)).toEqual(['pistol-squat', 'shrimp-squat', stepUp]);
  }
});

it('lists one squat and opens the matching configuration from search', () => {
  expect(Object.keys(models).filter(isCatalogueEntry)).toEqual(['squat']);
  for (const [q, id, selection] of [
    ['assisted squat', 'squat', { surface: 'supported-floor' }],
    ['single-leg high box squat', stepUp, { platform: 'high-box' }],
    ['step-up', stepUp, { platform: 'high-box' }],
    ['pistol squat', 'pistol-squat', { range: 'full-depth' }],
    ['front split squat', 'split-squat', { 'rear-foot': 'floor' }],
    ['vorne/hinten', 'split-squat', { 'rear-foot': 'floor' }],
    ['bulgarian', 'split-squat', { 'rear-foot': 'bench' }],
    ['shrimp intermediate', 'shrimp-squat', { stage: 'intermediate' }],
    ['advanced shrimp', 'shrimp-squat', { stage: 'advanced', 'load-device': 'none' }],
  ] as const) {
    const state = { ...emptyDiscovery(), q };
    expect(matchingSquats(models, state).map(member => member.id)).toEqual([id]);
    const query = new URLSearchParams(matchingPresetQuery(models[id]!, state));
    expect(readSelections(definition(id), query)).toMatchObject(selection);
  }
  expect(matchingSquats(models, { ...emptyDiscovery(), q: 'pistol', facets: { equipment: ['weighted-vest'] } })).toEqual([]);
});

it('uses one stance choice and only shows equipment in the split support control', () => {
  for (const locale of ['de', 'en'] as const) {
    const labels = [SQUAT_UI.parallel[locale], ...splitStances.map(stance => SQUAT_UI[stance][locale])];
    expect(labels).toEqual(['Parallel', 'Side Split', 'Front Split']);
    const { definition: split } = tunerData(data, definition('split-squat'), locale);
    const support = split.tuners.find(tuner => tuner.id === 'rear-foot')!;
    if (support.type !== 'choice') throw new Error('Expected a choice of supports');
    expect(visibleTunerOptions(support).map(option => option.id)).toEqual(['bench', 'strap']);
    for (const value of ['bench', 'strap']) {
      expect(selectedTunerOption(support, value, value)).toBe('floor');
    }
    for (const preset of split.presets) {
      expect(splitStance(preset.selections['rear-foot'])).toBe(preset.variantId === 'fedb-barbell-side-split-squat' ? 'side' : 'front');
    }
  }
});

it('remembers each split independently and drops incompatible equipment and jumps on first switch', () => {
  const split = definition('split-squat');
  const examples: Selections[] = [
    { 'rear-foot': 'bench', 'load-device': 'barbell' }, { 'rear-foot': 'strap' },
    { execution: 'jumping' }, { 'load-device': 'smith' },
  ];
  for (const changes of examples) {
    const memory = splitStanceMemory(split);
    const front = { ...defaultSelections(split), ...changes };
    memory.remember(front);
    const side = memory.switchTo('side', front);
    expect(side).toMatchObject({ 'rear-foot': 'side', execution: 'controlled', 'load-device': changes['load-device'] === 'barbell' ? 'barbell' : 'none' });
    expect(resolveConfiguration(split, side).permitted).toBe(true);
    memory.remember(side);
    expect(memory.switchTo('front', side)).toEqual(front);
    expect(memory.switchTo('side', front)).toEqual(side);
  }
});

it('opens the exact barbell side split from search and old links and exports its original variant', () => {
  const id = 'fedb-barbell-side-split-squat';
  const split = 'split-squat';
  const selections = configure(split, { 'rear-foot': 'side', 'load-device': 'barbell' });
  expect(data.exercises.get(id)).toMatchObject({ status: 'deprecated', replacedBy: [split] });
  expect(data.variants.get(id)).toMatchObject({ status: 'active', exerciseId: split });
  const moved = movedSquatPreset(data, id)!;
  const query = new URLSearchParams(moved.query);
  expect(readSquat(query).id).toBe(split);
  expect(readSelections(definition(split), query)).toEqual(selections);
  for (const q of ['barbell side split squat', 'side split', 'seitlich']) {
    const state = { ...emptyDiscovery(), q, facets: { pattern: ['squat'] } };
    expect(matchingSquats(models, state).map(item => item.id)).toEqual([split]);
    expect(squatQuery(split, matchingPresetQuery(models[split]!, state))).toBe(moved.query);
    expect(matchingSquats(models, { ...state, facets: { pattern: ['lunge'] } })).toEqual([]);
  }
  expect(matchingSquats(models, { ...emptyDiscovery(), q: 'barbell side split', facets: { equipment: ['weight-bench'] } })).toEqual([]);
  const result = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'en',
    exercises: [{ key: 'side', exerciseId: split, selections }] });
  expect(result.ok, JSON.stringify(result.issues)).toBe(true);
  expect(result.exercises[0]).toMatchObject({ exerciseId: split, variantId: id, setupId: 'source-barbell', name: 'Barbell Side Split Squat' });
  expect(resolveConfiguration(definition(split), { ...selections, 'load-device': 'none' }).evidence).toEqual([]);
  expect(resolveConfiguration(definition(split), { ...selections, 'load-device': 'none', execution: 'jumping' }).permitted).toBe(false);
});

it('distinguishes a high step-up platform from a pistol depth target', () => {
  const high = { ...emptyDiscovery(), facets: { equipment: ['high-box'], pattern: ['squat'] } };
  expect(matchingSquats(models, high).map(option => option.id)).toEqual([stepUp]);
  expect(matchingSquats(models, { ...high, q: 'pistol' })).toEqual([]);
  const standard = { ...emptyDiscovery(), facets: { equipment: ['box'] } };
  expect(matchingPresetQuery(models[stepUp]!, standard)).toBe('platform=box');
  expect(matchingSquats(models, { ...standard, q: 'high box' })).toEqual([]);
  expect(data.setups.get('high-box')?.equipment).toEqual(['high-box']);
  expect(data.setups.get('box')?.equipment).toEqual(['box']);
});

it('keeps separate workbook identities for the squat progressions, pistols and step-ups', () => {
  const cases: [string, Selections, string, string][] = [
    ['squat', { surface: 'supported-floor' }, 'squat-bodyweight', 'support-assisted'],
    ['squat', {}, 'squat-bodyweight', 'source-body-only'],
    ['split-squat', {}, 'split-squat', 'no-equipment'],
    ['split-squat', { 'rear-foot': 'bench' }, 'split-squat-rear-foot-elevated', 'weight-bench'],
    ['shrimp-squat', {}, 'shrimp-squat-beginner', 'no-equipment'],
    ['shrimp-squat', { stage: 'intermediate' }, 'shrimp-squat-intermediate', 'no-equipment'],
    ['shrimp-squat', { stage: 'advanced' }, 'shrimp-squat-advanced', 'no-equipment'],
    ['shrimp-squat', { stage: 'advanced', 'load-device': 'vest' }, 'shrimp-squat-advanced', 'weighted-vest'],
    ['pistol-squat', {}, 'pistol-squat', 'no-equipment'],
    ['pistol-squat', { range: 'box' }, 'pistol-squat-to-box', 'box'],
    [stepUp, {}, stepUp, 'high-box'],
    [stepUp, { platform: 'box' }, stepUp, 'box'],
  ];
  const exercises = cases.map(([exerciseId, overrides], i) => ({
    key: 'step-' + i, exerciseId, selections: configure(exerciseId, overrides),
  }));
  const result = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'en', exercises });
  expect(result.ok, JSON.stringify(result.issues)).toBe(true);
  expect(result.exercises.map(entry => [entry.exerciseId, entry.variantId, entry.setupId]))
    .toEqual(cases.map(([id, , variant, setup]) => [id, variant, setup]));
  expect(new Set(result.exercises.map(entry => entry.key)).size).toBe(cases.length);
  const rows = new XlsxPackage(generateWorkbook(result)).sheets[0]!.values.slice(2);
  expect(rows.map(row => row[0])).toEqual([
    'Assisted squat', 'Bodyweight squat', 'Split squat', 'Bulgarian split squat',
    'Beginner shrimp squat', 'Intermediate shrimp squat', 'Advanced shrimp squat',
    'Advanced shrimp squat with weighted vest', 'Pistol squat', 'Pistol squat to a box',
    'Single-Leg High Box Squat', 'Single-leg box step-up',
  ]);
});

it('keeps assistance distinct from band resistance and rejects jumping with an elevated foot', () => {
  const valid = (id: string, choices: Selections) => resolveConfiguration(definition(id), configure(id, choices));
  expect(valid('squat', { surface: 'supported-floor', 'load-device': 'band' }).permitted).toBe(false);
  expect(valid('split-squat', { 'rear-foot': 'bench', execution: 'jumping' }).permitted).toBe(false);
  expect(valid('shrimp-squat', { support: 'hand' }).evidence[0]?.setupId).toBe('support-assisted');
  expect(valid('split-squat', { 'load-device': 'dumbbell' }).evidence[0]?.setupId).toBe('source-dumbbell');
});

it('keeps Sissy squat independent and routes the previous weighted record to a plate', () => {
  const id = 'sissy-squat';
  const imported = 'fedb-weighted-sissy-squat';
  const model = exerciseDiscovery(data, id);
  const old = movedSquatPreset(data, imported)!;
  expect(old).toEqual({ exerciseId: id, query: 'load-device=weight-plate' });
  expect(data.exercises.get(imported)).toMatchObject({ status: 'deprecated', replacedBy: [id] });
  expect(data.variants.get(imported)).toMatchObject({ status: 'deprecated', replacedBy: ['sissy-squat-weighted'] });
  const nodes = mapPrototype(data, 'en').nodes.filter(node => node.id.includes('sissy'));
  expect(nodes.map(node => node.id)).toEqual([id]);
  expect(nodes[0]?.pattern).toBe('squat');
  expect(nodes[0]?.variants.find(variant => variant.name.startsWith('Weighted'))?.href).toBe('/en/exercises/sissy-squat/?' + old.query);
  expect(matchingPresetQuery(model, { ...emptyDiscovery(), q: 'sissy squat' })).toBe('');
  for (const q of ['weighted sissy squat', 'sissy hantelscheibe']) {
    expect(matchingPresetQuery(model, { ...emptyDiscovery(), q })).toBe(old.query);
    expect(matchesExerciseDiscovery(model, { ...emptyDiscovery(), q, facets: { equipment: ['none'] } })).toBe(false);
  }
  expect(matchingPresetQuery(model, { ...emptyDiscovery(), facets: { equipment: ['weight-plate'] } })).toBe(old.query);
  expect(matchesExerciseDiscovery(model, { ...emptyDiscovery(), facets: { equipment: ['barbell'] } })).toBe(false);
});

it('defaults to an unweighted sissy squat and exports the weighted version separately', () => {
  const exerciseId = 'sissy-squat';
  const standard = defaultSelections(definition(exerciseId));
  expect(standard['load-device']).toBe('none');
  const result = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'en', exercises: [
    { key: 'plain', exerciseId, selections: standard },
    { key: 'loaded', exerciseId, selections: { ...standard, 'load-device': 'weight-plate' } },
  ] });
  expect(result.ok, JSON.stringify(result.issues)).toBe(true);
  expect(result.exercises.map(entry => [entry.variantId, entry.setupId, entry.equipmentIds])).toEqual([
    ['sissy-squat-bodyweight', 'no-equipment', []],
    ['sissy-squat-weighted', 'weight-plate', ['weight-plate']],
  ]);
  const rows = new XlsxPackage(generateWorkbook(result)).sheets[0]!.values.slice(2);
  expect(rows.map(row => row[0])).toEqual(['Bodyweight sissy squat', 'Weighted sissy squat']);
});

it('names only the controlled, shoulder-width bodyweight box configuration Sit Squat', () => {
  const squat = definition('squat');
  const sit = configure('squat', { target: 'box', range: 'to-target' });
  const result = resolveConfiguration(squat, sit);
  expect(result.permitted).toBe(true);
  expect(result.evidence).toMatchObject([{ variantId: 'squat-sit', setupId: 'box' }]);
  const alternatives: Selections[] = [
    { target: 'bench' }, { stance: 'wide' }, { execution: 'explosive' },
    { 'load-device': 'barbell', 'load-position': 'back' },
  ];
  for (const change of alternatives) {
    const other = resolveConfiguration(squat, { ...sit, ...change });
    expect(other.evidence.map(item => item.variantId)).not.toContain('squat-sit');
  }
  expect(resolveConfiguration(squat, { ...sit, range: 'above-parallel' }).permitted).toBe(false);
  for (const q of ['Sit Squat', 'Sit Squats']) {
    const state = { ...emptyDiscovery(), q };
    expect(matchingSquats(models, state).map(option => option.id)).toEqual(['squat']);
    const query = new URLSearchParams(matchingPresetQuery(models.squat!, state));
    expect(resolveConfiguration(squat, readSelections(squat, query)).key).toBe(result.key);
    expect(matchingSquats(models, { ...state, facets: { equipment: ['none'] } })).toEqual([]);
  }
});

it('preserves the original partial squat without a box separately in links and workbooks', () => {
  const original = 'fedb-sit-squats';
  const squat = definition('squat');
  const partial = configure('squat', { range: 'above-parallel' });
  const sit = configure('squat', { target: 'box', range: 'to-target' });
  expect(data.exercises.get(original)).toMatchObject({ status: 'deprecated', replacedBy: ['squat'] });
  const graph = mapPrototype(data, 'de');
  expect(graph.nodes.some(node => node.id === original)).toBe(false);
  const links = graph.nodes.find(node => node.id === 'squat')!.variants;
  for (const [id, name, selections] of [[original, 'Partial Squat', partial], ['squat-sit', 'Sit Squat', sit]] as const) {
    const link = movedSquatPreset(data, id)!;
    expect(links.find(item => item.name === name)?.href).toBe('/de/exercises/squat/?' + link.query);
    const query = new URLSearchParams(link.query);
    expect(resolveConfiguration(squat, readSelections(squat, query)).key).toBe(resolveConfiguration(squat, selections).key);
  }
  const result = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'en', exercises: [
    { key: 'sit', exerciseId: 'squat', selections: sit },
    { key: 'partial', exerciseId: 'squat', selections: partial },
  ] });
  expect(result.ok, JSON.stringify(result.issues)).toBe(true);
  expect(result.exercises.map(entry => [entry.name, entry.variantId, entry.setupId])).toEqual([
    ['Sit Squat', 'squat-sit', 'box'], ['Partial Squat', original, 'no-equipment'],
  ]);
});
