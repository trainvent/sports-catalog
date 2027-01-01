import { expect, it } from 'vitest';
import { buildExport } from '../lib/export/build.ts';
import { defaultSelections, presetSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { resolveMetadata } from '../lib/model/resolve.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { configurationMatchesDiscovery, emptyDiscovery } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';

const catalog = await loadCatalog();
const definition = (id: string) => catalog.compositions.find((entry) => entry.id === id)!;
const configured = (id: string, values: Record<string, string | number>) => resolveConfiguration(definition(id), { ...defaultSelections(definition(id)), ...values });

it('covers every active Calisthenics, Yoga and Streetlifting exercise and every active preset pair', () => {
  const exercises = catalog.exercises.filter((exercise) => exercise.status === 'active' && exercise.tags?.some((tag) => tag === 'calisthenics' || tag === 'streetlifting' || tag === 'yoga'));
  expect(exercises).toHaveLength(36);
  expect(exercises.map(exercise => exercise.id)).toContain('sissy-squat');
  for (const exercise of exercises) {
    const composition = definition(exercise.id);
    expect(composition, exercise.id).toBeDefined();
    const pairs = catalog.variants.filter((variant) => variant.status === 'active' && variant.exerciseId === exercise.id).flatMap((variant) => variant.setups.map((pair) => `${variant.id}|${pair.setupId}`)).sort();
    expect(composition.presets.map((preset) => `${preset.variantId}|${preset.setupId}`).sort(), exercise.id).toEqual(pairs);
    for (const preset of composition.presets) expect(resolveConfiguration(composition, presetSelections(composition, preset)).problems.every((problem) => problem.kind === 'missing'), `${preset.variantId}|${preset.setupId}`).toBe(true);
  }
  expect(JSON.parse(buildExport(catalog, '0.4.0').catalog).compositions).toHaveLength(exercises.length);
});

it('keeps new combinations selectable without borrowing neighbouring instructions or metadata', () => {
  expect(configured('dip', { torso: 'leaning', range: 'elbows-right-angle', resistance: 'dip-belt' })).toMatchObject({ permitted: true, evidence: [] });
  expect(configured('pistol-squat', { support: 'none', resistance: 'counterweight', range: 'full-depth', 'counterweight-equipment': 'weight-plate', 'tempo-eccentric': 3 })).toMatchObject({ permitted: true, evidence: [] });
  expect(configured('pike-push-up', { 'hand-support': 'blocks', 'foot-support': 'box', range: 'below-hands' })).toMatchObject({ permitted: true, evidence: [] });
});

it('allows freestanding handstand push-ups without wall equipment or wall-preset evidence', async () => {
  const composition = definition('handstand-push-up');
  const footSupport = composition.tuners.find((tuner) => tuner.id === 'foot-support');
  expect(footSupport).toMatchObject({ name: { en: 'Foot support' }, options: expect.arrayContaining([expect.objectContaining({ id: 'none', equipmentIds: [] }), expect.objectContaining({ id: 'wall', equipmentIds: ['wall'] })]) });
  const data = await siteData();
  const discovery = tunerData(data, composition, 'en').discovery;
  const wallFilter = emptyDiscovery();
  wallFilter.facets.equipment = ['wall'];
  for (const [support, range] of [['floor', 'head-to-floor'], ['blocks', 'below-hands']]) {
    const selected = { ...defaultSelections(composition), 'foot-support': 'none', 'hand-support': support!, range: range! };
    const result = resolveConfiguration(composition, selected);
    expect(result).toMatchObject({ permitted: true, evidence: [] });
    expect(result.activeTuners.some((tuner) => tuner.id === 'wall-orientation')).toBe(false);
    expect(result.selections).not.toHaveProperty('wall-orientation');
    expect(configurationMatchesDiscovery(discovery, wallFilter, selected)).toBe(false);
  }
  const wall = defaultSelections(composition);
  expect(resolveConfiguration(composition, wall).evidence[0]?.variantId).toBe('handstand-push-up-wall');
  expect(resolveConfiguration(composition, { ...wall, 'wall-orientation': 'chest-to-wall' }).evidence[0]?.variantId).toBe('handstand-push-up-wall-chest-to-wall');
  expect(configurationMatchesDiscovery(discovery, wallFilter, wall)).toBe(true);
});

it('rejects apparatus-incompatible ranges, grips and loads without changing selected values', () => {
  expect(configured('pike-push-up', { range: 'below-hands' }).problems).toContainEqual(expect.objectContaining({ tunerId: 'range', kind: 'incompatible' }));
  expect(configured('pull-up', { grip: 'neutral' }).problems).toContainEqual(expect.objectContaining({ tunerId: 'grip', kind: 'incompatible' }));
  expect(configured('squat', { 'load-device': 'none', 'load-position': 'overhead' }).problems).toContainEqual(expect.objectContaining({ tunerId: 'load-position', kind: 'incompatible' }));
  expect(configured('pull-up', { 'bar-hands': 'one', resistance: 'none' }).evidence[0]?.variantId).toBe('pull-up-one-arm');
  expect(configured('pull-up', { 'bar-hands': 'one', grip: 'underhand' }).permitted).toBe(false);
});

it('uses one chest-to-bar target and retains the older variant for history', () => {
  const composition = definition('pull-up');
  const old = 'high-pull-chest-to-bar-intent';
  expect(composition.presets.some(p => p.variantId === old)).toBe(false);
  expect(composition.presets.find(p => p.variantId === 'pull-up-chest-to-bar')?.selections['pull-target']).toBe('chest-contact');
  expect(catalog.variants.find(v => v.id === old)).toMatchObject({status: 'deprecated', replacedBy: ['pull-up-chest-to-bar']});
});

it('keeps ambiguous presets partial and never fills their gaps from page defaults', () => {
  for (const [id, variantId, setupId, missing] of [
    ['dip', 'dip-upright', 'gymnastic-rings', 'range'],
    ['fedb-bench-dips', 'fedb-bench-dips', 'bench-hand-support', 'foot-support'],
    ['squat', 'squat-to-target', 'source-barbell', 'target'],
  ]) {
    const composition = definition(id!);
    const preset = composition.presets.find((preset) => preset.variantId === variantId && preset.setupId === setupId)!;
    const selected = presetSelections(composition, preset);
    expect(selected[missing!]).toBeNull();
    expect(resolveConfiguration(composition, selected)).toMatchObject({ complete: false, evidence: [] });
  }
});

it('keeps holds, walking and undefined movement sequences free of concentric/eccentric timing', () => {
  for (const id of ['wall-handstand', 'handstand-walk', 'bear-crawl', 'mike-tyson-push-up']) expect(definition(id).tuners.some((tuner) => tuner.type === 'seconds'), id).toBe(false);
  for (const id of ['pull-up', 'dip', 'pistol-squat', 'pike-push-up']) {
    const composition = definition(id);
    expect(composition.tuners.filter((tuner) => tuner.type === 'seconds').map((tuner) => tuner.default)).toEqual([null, null]);
    expect(resolveConfiguration(composition, { ...defaultSelections(composition), 'tempo-concentric': 2 }).evidence).toEqual([]);
  }
});

it('applies the approved support corrections without inventing an unassisted one-arm chin-up', () => {
  for (const [variantId, setupId] of [['chin-up-one-arm', 'straight-bar-towel-assisted'], ['pull-up-neutral', 'straight-bar-neutral-handles'], ['pike-push-up-deficit', 'hand-support-blocks'], ['handstand-push-up-wall-deeper', 'wall-hand-support-blocks'], ['fedb-bench-dips', 'bench-hand-support']]) {
    expect(catalog.variants.find((variant) => variant.id === variantId)!.setups.some((pair) => pair.setupId === setupId), variantId).toBe(true);
  }
  expect(catalog.variants.find((variant) => variant.id === 'chin-up-one-arm')!.name.en).toBe('Towel-assisted chin-up');
});

it('treats underhand and mixed grip as settings of Pull-up without borrowing Chin-up balance', () => {
  expect(catalog.exercises.find((exercise) => exercise.id === 'chin-up')).toMatchObject({ status: 'deprecated', replacedBy: ['pull-up'] });
  const composition = definition('pull-up');
  expect(composition.tuners.find((tuner) => tuner.id === 'grip')).toMatchObject({ options: expect.arrayContaining([expect.objectContaining({ id: 'underhand' }), expect.objectContaining({ id: 'mixed' })]) });
  for (const id of ['chin-up', 'chin-up-one-arm']) {
    const variant = catalog.variants.find((variant) => variant.id === id)!;
    expect(variant.exerciseId).toBe('pull-up');
    expect(resolveMetadata(catalog.exercises.find((exercise) => exercise.id === 'pull-up')!, variant).balance.value).toBeNull();
  }
});

it('retires the rejected towel-assisted variant without reinterpreting it as an unassisted chin-up', () => {
  expect(catalog.variants.find((variant) => variant.id === 'chin-up-one-arm')).toMatchObject({ status: 'deprecated', replacedBy: ['chin-up'] });
  const composition = definition('pull-up');
  expect(composition.presets.some((preset) => preset.variantId === 'chin-up-one-arm')).toBe(false);
  expect(composition.tuners.flatMap((tuner) => tuner.type === 'choice' ? tuner.options.flatMap((option) => option.equipmentIds ?? []) : [])).not.toContain('towel');
});

it('keeps Rocky as an alternating-target Pull-up variation with its own source facts', () => {
  const id = 'fedb-rocky-pull-ups-pulldowns';
  expect(catalog.exercises.find((exercise) => exercise.id === id)).toMatchObject({ status: 'deprecated', replacedBy: ['pull-up'] });
  const variant = catalog.variants.find((variant) => variant.id === id)!;
  expect(variant).toMatchObject({ exerciseId: 'pull-up', status: 'active', balance: null, execution: 'unknown', range: 'unknown', grip: 'unknown' });
  expect(variant.instructions!.en).toHaveLength(6);
  const composition = definition('pull-up');
  const preset = composition.presets.find((preset) => preset.variantId === id)!;
  expect(preset.selections).toMatchObject({ grip: 'overhand', 'hand-spacing': 'wide', 'pull-target': 'alternating-front-back' });
  expect(preset.selections.execution).toBeUndefined();
  const selected = presetSelections(composition, preset);
  expect(resolveConfiguration(composition, selected).problems.every((problem) => problem.kind === 'missing')).toBe(true);
  expect(resolveMetadata(catalog.exercises.find((exercise) => exercise.id === 'pull-up')!, variant).balance.value).toBeNull();
  expect(configured('pull-up', { 'pull-target': 'alternating-front-back', grip: 'underhand', 'hand-spacing': 'wide' }).permitted).toBe(false);
});

it('filters hand-supported pistol squats by pole', async () => {
  const data = await siteData();
  const state = emptyDiscovery();
  state.facets.equipment = ['none'];
  const selected = { ...defaultSelections(definition('pistol-squat')), support: 'hand' };
  const model = tunerData(data, definition('pistol-squat'), 'en').discovery;
  expect(configurationMatchesDiscovery(model, state, selected)).toBe(false);
  state.facets.equipment = ['unknown'];
  expect(configurationMatchesDiscovery(model, state, selected)).toBe(false);
  state.facets.equipment = ['pole'];
  expect(configurationMatchesDiscovery(model, state, selected)).toBe(true);
});

it('validates all new definitions, attribution and pending German wording', async () => {
  expect(await validateCatalog(catalog)).toEqual([]);
});

it('keeps the timed yoga handstand freestanding by default and preserves both wall presets', () => {
  const id = 'wall-handstand';
  const family = catalog.exercises.find(exercise => exercise.id === id)!;
  expect(family.name.de).toBe('Handstand');
  expect(family.tags).toContain('yoga');
  expect(family.static).toBe(true);
  for (const [support, variantId, setupId] of [
    ['none', 'freestanding-handstand', 'no-equipment'],
    ['back-to-wall', 'wall-handstand', 'wall'],
    ['chest-to-wall', 'wall-handstand-chest-to-wall', 'wall'],
  ] as const) {
    const selection: Record<string, string> = support === 'none' ? {} : { 'wall-orientation': support };
    expect(configured(id, selection).evidence).toMatchObject([{ variantId, setupId }]);
    expect(catalog.variants.find(variant => variant.id === variantId)?.unit).toBe('seconds');
  }
});
