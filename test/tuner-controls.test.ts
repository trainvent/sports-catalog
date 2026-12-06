import { expect, it } from 'vitest';
import { defaultSelections } from '../lib/model/composition.ts';
import { emptyDiscovery, projectDiscoveryChoices } from '../lib/model/discovery.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { availableTunerOptions } from '../site/src/lib/tuner-controls.ts';

const data = await siteData();
const definition = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const selected = defaultSelections(definition);
const choice = (id: string) => definition.tuners.find((tuner) => tuner.id === id && tuner.type === 'choice')! as Extract<(typeof definition.tuners)[number], { type: 'choice' }>;

it('disables an incompatible option without changing the selected grip', () => {
  const tuner = choice('hand-direction');
  const incompatible = { ...selected, 'hand-direction': 'underhand' };
  const options = availableTunerOptions(tuner, incompatible);
  expect(options.map((option) => option.id)).toEqual(['forward']);
  expect(incompatible['hand-direction']).toBe('underhand');
});

it('limits enabled resistance choices without changing the selected value', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['weight-plate'];
  const projection = projectDiscoveryChoices(tunerData(data, definition, 'en').discovery, state);
  const tuner = choice('resistance');
  const options = availableTunerOptions(tuner, selected, projection);
  expect(options.map((option) => option.id)).toEqual(['plate']);
  expect(selected.resistance).toBe('none');
});

it('offers alternate grips on a bar', () => {
  const tuner = choice('hand-direction');
  expect(availableTunerOptions(tuner, { ...selected, equipment: 'bar' }).map((option) => option.id)).toEqual(['forward', 'underhand']);
});
