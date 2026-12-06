import { expect, it } from 'vitest';
import { defaultSelections } from '../lib/model/composition.ts';
import { emptyDiscovery, projectDiscoveryChoices } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { hasTunerChoice, visibleTunerOptions } from '../site/src/lib/tuner-controls.ts';

const data = await siteData();
const definition = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const selected = defaultSelections(definition);
const choice = (id: string) => definition.tuners.find((tuner) => tuner.id === id && tuner.type === 'choice')! as Extract<(typeof definition.tuners)[number], { type: 'choice' }>;

it('hides fixed range and hand direction controls', () => {
  for (const id of ['range', 'hand-direction']) {
    const tuner = choice(id);
    expect(hasTunerChoice(tuner, selected, visibleTunerOptions(tuner, selected)), id).toBe(false);
  }
});

it('hides a selected option that no longer meets its equipment requirement', () => {
  const tuner = choice('hand-direction');
  const incompatible = { ...selected, 'hand-direction': 'underhand' };
  const options = visibleTunerOptions(tuner, incompatible);
  expect(options.map((option) => option.id)).toEqual(['forward']);
  expect(hasTunerChoice(tuner, incompatible, options)).toBe(true);
  expect(incompatible['hand-direction']).toBe('underhand');
});

it('hides the selected resistance when filters exclude it and offers the matching choice', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['weight-plate'];
  const projection = projectDiscoveryChoices(tunerData(data, definition, 'en').discovery, state);
  const tuner = choice('resistance');
  const options = visibleTunerOptions(tuner, selected, projection);
  expect(options.map((option) => option.id)).toEqual(['plate']);
  expect(hasTunerChoice(tuner, selected, options)).toBe(true);
  const plate = { ...selected, resistance: 'plate' };
  expect(hasTunerChoice(tuner, plate, visibleTunerOptions(tuner, plate, projection))).toBe(false);
  expect(selected.resistance).toBe('none');
});

it('shows alternate grips on a bar and offers a missing fixed choice', () => {
  const tuner = choice('hand-direction');
  expect(visibleTunerOptions(tuner, { ...selected, equipment: 'bar' }).map((option) => option.id)).toEqual(['forward', 'underhand']);
  const range = choice('range');
  const missing = { ...selected, range: null };
  expect(hasTunerChoice(range, missing, visibleTunerOptions(range, missing))).toBe(true);
});
