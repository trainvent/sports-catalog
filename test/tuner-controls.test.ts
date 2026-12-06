import { expect, it } from 'vitest';
import { defaultSelections } from '../lib/model/composition.ts';
import { emptyDiscovery, projectDiscoveryChoices } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { showTunerControl, visibleTunerOptions } from '../site/src/lib/tuner-controls.ts';

const data = await siteData();
const definition = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const selected = defaultSelections(definition);
const choice = (id: string) => definition.tuners.find((tuner) => tuner.id === id && tuner.type === 'choice')! as Extract<(typeof definition.tuners)[number], { type: 'choice' }>;

it('hides fixed range and hand direction controls', () => {
  for (const id of ['range', 'hand-direction']) {
    const tuner = choice(id);
    expect(showTunerControl(tuner, selected, visibleTunerOptions(tuner, selected)), id).toBe(false);
  }
});

it('hides a selected option that no longer meets its equipment requirement', () => {
  const tuner = choice('hand-direction');
  const incompatible = { ...selected, 'hand-direction': 'underhand' };
  const options = visibleTunerOptions(tuner, incompatible);
  expect(options.map((option) => option.id)).toEqual(['forward']);
  expect(showTunerControl(tuner, incompatible, options)).toBe(true);
  expect(incompatible['hand-direction']).toBe('underhand');
});

it('hides the selected resistance when filters exclude it and offers the matching choice', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['weight-plate'];
  const projection = projectDiscoveryChoices(tunerData(data, definition, 'en').discovery, state);
  const tuner = choice('resistance');
  const options = visibleTunerOptions(tuner, selected, projection);
  expect(options.map((option) => option.id)).toEqual(['plate']);
  expect(showTunerControl(tuner, selected, options)).toBe(true);
  const plate = { ...selected, resistance: 'plate' };
  expect(showTunerControl(tuner, plate, visibleTunerOptions(tuner, plate, projection))).toBe(false);
  expect(selected.resistance).toBe('none');
});

it('shows alternate grips on a bar and offers a missing fixed choice', () => {
  const tuner = choice('hand-direction');
  expect(visibleTunerOptions(tuner, { ...selected, equipment: 'bar' }).map((option) => option.id)).toEqual(['forward', 'underhand']);
  const range = choice('range');
  const missing = { ...selected, range: null };
  expect(showTunerControl(range, missing, visibleTunerOptions(range, missing))).toBe(true);
});

it('keeps required wall support visible even when there is only one matching orientation', () => {
  const walls = data.catalog.compositions.flatMap((definition) => definition.tuners.filter((tuner) => tuner.type === 'choice' && tuner.options.some((option) => option.equipmentIds?.includes('wall'))).map((tuner) => ({ definition, tuner })));
  expect(walls.length).toBeGreaterThan(0);
  for (const { definition, tuner } of walls) {
    if (tuner.type !== 'choice') throw new Error('Expected choice tuner');
    const selected = defaultSelections(definition);
    for (const option of tuner.options.filter((option) => option.equipmentIds?.includes('wall'))) {
      const current = { ...selected, [tuner.id]: option.id };
      expect(showTunerControl(tuner, current, [option]), `${definition.id}: ${option.id}`).toBe(true);
    }
  }
});
