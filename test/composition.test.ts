import { beforeAll, describe, expect, it } from 'vitest';
import { siteData } from '../site/src/lib/catalog.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { configurationQuery, defaultSelections, matchesCompositionFilters, optionMatchesFilters, presetMatchesFilters, presetSelections, readCompositionFilters, readSelections, resolveConfiguration, type CompositionDefinition, type Selections } from '../lib/model/composition.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { buildExport } from '../lib/export/build.ts';
import type { Catalog } from '../lib/model/types.ts';

let catalog: Catalog;
let muscleUp: CompositionDefinition;
let pushUp: CompositionDefinition;
beforeAll(async () => {
  catalog = await loadCatalog();
  muscleUp = catalog.compositions.find((definition) => definition.id === 'muscle-up')!;
  pushUp = catalog.compositions.find((definition) => definition.id === 'push-up')!;
});

describe('exercise composition', () => {
  it('permits a new combination without matching it to the nearest preset', () => {
    const result = resolveConfiguration(muscleUp, { ...defaultSelections(muscleUp), execution: 'kipping', resistance: 'band-assisted' });
    expect(result.permitted).toBe(true);
    expect(result.evidence).toEqual([]);
  });

  it('allows independent grip and hand orientation on the bar and rings', () => {
    const keys = new Set<string>();
    for (const equipment of ['bar', 'rings']) {
      for (const grip of ['regular', 'false-grip']) {
        for (const direction of ['overhand', 'neutral', 'underhand']) {
          const selected = { ...defaultSelections(muscleUp), equipment, grip, 'hand-direction': direction };
          const result = resolveConfiguration(muscleUp, selected);
          expect(result.permitted).toBe(true);
          expect(readSelections(muscleUp, new URLSearchParams(configurationQuery(muscleUp, selected)))).toEqual(selected);
          const known = (equipment === 'bar' && grip === 'regular' && direction === 'overhand')
            || (equipment === 'rings' && grip === 'false-grip' && direction === 'neutral');
          expect(result.evidence).toHaveLength(known ? 1 : 0);
          keys.add(result.key);
        }
      }
    }
    expect(keys.size).toBe(12);
  });

  it('keeps old Muscle-up links and saved selections matched to their presets', () => {
    for (const preset of muscleUp.presets.filter(preset => preset.selections.grip)) {
      const current = presetSelections(muscleUp, preset);
      const old: Selections = { ...current };
      delete old['hand-direction'];
      if (old.grip === 'regular') old.grip = 'overhand';
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(old)) if (value !== null) query.set(key, String(value));
      expect(readSelections(muscleUp, query)).toEqual(current);
      expect(resolveConfiguration(muscleUp, old)).toMatchObject({ selections: current, evidence: [preset] });
      if (old.equipment === 'rings') expect(current['hand-direction']).toBe('neutral');
    }
    const ringLink = new URLSearchParams('equipment=rings&execution=strict&grip=overhand&laterality=bilateral&range=full&resistance=band-assisted');
    expect(resolveConfiguration(muscleUp, readSelections(muscleUp, ringLink))).toMatchObject({
      permitted: true, evidence: [], selections: { equipment: 'rings', grip: 'regular', 'hand-direction': 'overhand', resistance: 'band-assisted' },
    });
  });

  it('separates laterality, support and execution, excluding inactive hand spacing', () => {
    const values = { ...defaultSelections(pushUp), equipment: 'bench', laterality: 'unilateral', execution: 'explosive', 'hand-spacing': 'wide' };
    const result = resolveConfiguration(pushUp, values);
    expect(result.permitted).toBe(true);
    expect(result.selections).not.toHaveProperty('hand-spacing');
    expect(result.key).not.toContain('hand-spacing');
    expect(values['hand-spacing']).toBe('wide');
    expect(resolveConfiguration(pushUp, { ...values, laterality: 'bilateral' }).selections['hand-spacing']).toBe('wide');
  });

  it('keeps the ordinary push-up as exact source evidence but not the new handles setup', () => {
    const known = resolveConfiguration(pushUp, defaultSelections(pushUp));
    expect(known.evidence).toEqual([expect.objectContaining({ variantId: 'push-up', setupId: 'source-body-only' })]);
    expect(resolveConfiguration(pushUp, { ...defaultSelections(pushUp), equipment: 'handles' })).toMatchObject({ permitted: true, evidence: [] });
  });

  it('keeps floor explicit and visible as the default support for hands and feet', () => {
    const defaults = defaultSelections(pushUp);
    expect(defaults.equipment).toBe('floor');
    expect(defaults['foot-support']).toBe('floor');
    const result = resolveConfiguration(pushUp, defaults);
    expect(result.activeTuners.map((tuner) => tuner.id)).toContain('foot-support');
    expect(result.permitted).toBe(true);
  });

  it('filters elevated feet without rewriting the actual support settings', () => {
    const defaults = defaultSelections(pushUp);
    const filters = { 'body-angle': 'feet-elevated' };
    expect(pushUp.tuners.some((tuner) => tuner.id === 'angle')).toBe(false);
    expect(matchesCompositionFilters(pushUp, filters, defaults)).toBe(false);
    expect(resolveConfiguration(pushUp, defaults).permitted).toBe(true);
    expect(optionMatchesFilters(pushUp, filters, 'foot-support', 'floor')).toBe(false);
    expect(optionMatchesFilters(pushUp, filters, 'foot-support', 'bench')).toBe(true);
    expect(matchesCompositionFilters(pushUp, filters, { ...defaults, 'foot-support': 'bench' })).toBe(true);
    expect(defaults['foot-support']).toBe('floor');
  });

  it('filters possible configurations rather than only the preset list', () => {
    const values = { ...defaultSelections(pushUp), equipment: 'handles', 'foot-support': 'ball', laterality: 'unilateral', execution: 'explosive', resistance: 'weighted-vest' };
    expect(matchesCompositionFilters(pushUp, { 'body-angle': 'feet-elevated' }, values)).toBe(true);
    expect(optionMatchesFilters(pushUp, { 'body-angle': 'feet-elevated' }, 'equipment', 'handles')).toBe(true);
    expect(resolveConfiguration(pushUp, values)).toMatchObject({ permitted: true, evidence: [] });
  });

  it('retains known preset filter facts without filling unknown support', () => {
    const partial = pushUp.presets.find((preset) => preset.variantId === 'push-up-decline' && preset.setupId === 'source-body-only')!;
    expect(presetSelections(pushUp, partial)['foot-support']).toBeNull();
    expect(presetMatchesFilters(pushUp, { 'body-angle': 'feet-elevated' }, partial)).toBe(true);
    expect(presetMatchesFilters(pushUp, { 'body-angle': 'level' }, partial)).toBe(false);
    expect(resolveConfiguration(pushUp, presetSelections(pushUp, partial)).complete).toBe(false);
  });

  it('shares filter context without including it in configuration identity', () => {
    const values = defaultSelections(pushUp);
    const query = new URLSearchParams(configurationQuery(pushUp, values));
    query.set('filter-body-angle', 'feet-elevated');
    expect(readCompositionFilters(pushUp, query)).toEqual({ 'body-angle': 'feet-elevated' });
    expect(resolveConfiguration(pushUp, readSelections(pushUp, query)).key).toBe(resolveConfiguration(pushUp, values).key);
    expect(configurationQuery(pushUp, readSelections(pushUp, query))).not.toContain('filter-');
  });

  it('keeps unspecified preset fields missing rather than treating them as wildcards', () => {
    const preset = muscleUp.presets.find((preset) => preset.variantId === 'muscle-up-jumping')!;
    const values = presetSelections(muscleUp, preset);
    expect(values.equipment).toBe('bar');
    expect(values.grip).toBeNull();
    expect(resolveConfiguration(muscleUp, values)).toMatchObject({ complete: false, permitted: false, evidence: [] });
  });

  it('accepts positive phase times, while keeping timed configurations without exact evidence', () => {
    const values = { ...defaultSelections(muscleUp), 'tempo-concentric': 1, 'tempo-eccentric': 2 };
    expect(resolveConfiguration(muscleUp, values)).toMatchObject({ permitted: true, evidence: [] });
    expect(defaultSelections(muscleUp)['tempo-concentric']).toBeNull();
    for (const invalid of [-1, 0, Infinity, NaN, '2']) expect(resolveConfiguration(muscleUp, { ...values, 'tempo-eccentric': invalid }).problems).toContainEqual({ tunerId: 'tempo-eccentric', kind: 'invalid' });
  });

  it('produces stable, shareable selections without quietly replacing invalid input', () => {
    const values = { ...defaultSelections(pushUp), equipment: 'handles', 'tempo-concentric': 1.5 };
    const query = configurationQuery(pushUp, values);
    const restored = readSelections(pushUp, new URLSearchParams(query));
    expect(resolveConfiguration(pushUp, restored).key).toBe(resolveConfiguration(pushUp, values).key);
    expect(configurationQuery(pushUp, Object.fromEntries(Object.entries(values).reverse()))).toBe(query);
    expect(resolveConfiguration(pushUp, readSelections(pushUp, new URLSearchParams('equipment=made-up'))).problems).toContainEqual({ tunerId: 'equipment', kind: 'invalid' });
    expect(readSelections(pushUp, new URLSearchParams('tempo-concentric=not-a-number'))['tempo-concentric']).toBeNaN();
  });

  it('does not make a tuner active through a hidden dependency', () => {
    const definition = structuredClone(pushUp);
    definition.tuners.find((tuner) => tuner.id === 'hand-direction')!.when = [{ tunerId: 'hand-spacing', values: ['wide'] }];
    const result = resolveConfiguration(definition, { ...defaultSelections(definition), laterality: 'unilateral', 'hand-spacing': 'wide' });
    expect(result.selections).not.toHaveProperty('hand-direction');
  });
});

describe('composition integration', () => {
  it('validates actual definitions and includes them in offline and per-exercise exports', async () => {
    expect(await validateCatalog(catalog)).toEqual([]);
    const output = buildExport(catalog, '0.3.0');
    const published = (await siteData()).catalog.compositions;
    expect(JSON.parse(output.catalog).compositions).toEqual(published);
    expect(JSON.parse(output.files.get('compositions.json')!).compositions).toEqual(published);
    expect(JSON.parse(output.files.get('exercises/muscle-up.json')!).composition).toEqual(published.find(d => d.id === muscleUp.id));
    expect(JSON.parse(output.files.get('exercises/push-up.json')!).equipment).toContainEqual(expect.objectContaining({ id: 'push-up-handles' }));
    expect(JSON.parse(output.files.get('exercises.json')!).exercises.find((exercise: { id: string }) => exercise.id === 'push-up').facets.equipment).toContain('push-up-handles');
  });

  it('rejects broken references, defaults and cyclic applicability', async () => {
    const changed = structuredClone(catalog);
    const definition = changed.compositions.find((definition) => definition.id === 'push-up')!;
    const equipment = definition.tuners.find((tuner) => tuner.id === 'equipment')!;
    if (equipment.type !== 'choice') throw new Error('Expected equipment choice');
    equipment.default = 'missing';
    equipment.options[0]!.equipmentIds = ['missing-equipment'];
    equipment.when = [{ tunerId: 'hand-spacing', values: ['wide'] }];
    definition.tuners.find((tuner) => tuner.id === 'hand-spacing')!.when = [{ tunerId: 'equipment', values: ['floor'] }];
    definition.presets[0]!.setupId = 'missing-setup';
    const messages = (await validateCatalog(changed)).map((issue) => issue.message);
    expect(messages).toEqual(expect.arrayContaining(['unknown default for "equipment"', 'unknown equipment "missing-equipment"', 'cyclic tuner applicability']));
    expect(messages.some((message) => message.includes('not compatible'))).toBe(true);
  });

  it('requires user approval for German nested tuner wording', async () => {
    const changed = structuredClone(catalog);
    const definition = changed.compositions.find((definition) => definition.id === 'muscle-up')!;
    definition.tuners.find(tuner => tuner.id === 'execution')!.name.de = 'Technik';
    expect(await validateCatalog(changed)).toContainEqual({ where: 'composition:muscle-up/execution', message: 'German name has no approved review entry' });
  });

  it('rejects broken filter references and contradictory preset filter facts', async () => {
    const changed = structuredClone(catalog);
    const definition = changed.compositions.find((definition) => definition.id === 'push-up')!;
    definition.filters![0]!.options[0]!.matches[0]![0]!.tunerId = 'missing';
    definition.presets.find((preset) => preset.variantId === 'push-up' && preset.setupId === 'source-body-only')!.filterValues = { 'body-angle': 'feet-elevated' };
    const messages = (await validateCatalog(changed)).map((issue) => issue.message);
    expect(messages).toContain('condition needs choice tuner "missing"');
    expect(messages).toContain('preset contradicts filter "body-angle=feet-elevated"');
  });
});
