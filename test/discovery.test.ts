import { describe, expect, it } from 'vitest';
import { configurationMatchesDiscovery, emptyDiscovery, presetMatchesDiscovery, projectDiscoveryChoices, readDiscovery, writeDiscovery } from '../lib/model/discovery.ts';
import { configurationQuery, defaultSelections, readSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { filterGroups } from '../site/src/lib/browse.ts';

const data = await siteData();
const pushUp = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const muscleUp = data.catalog.compositions.find((definition) => definition.id === 'muscle-up')!;
const discovery = tunerData(data, pushUp, 'en').discovery;

describe('shared discovery state', () => {
  it('keeps equipment filters separate from selected equipment and tempo', () => {
    const chosen = { ...defaultSelections(pushUp), equipment: 'handles', 'tempo-concentric': 1 };
    const state = emptyDiscovery();state.facets.equipment = ['weight-bench'];state.composition['body-angle'] = 'feet-elevated';
    const query = writeDiscovery(new URLSearchParams(configurationQuery(pushUp, chosen)), state);
    expect(query.get('equipment')).toBe('handles');
    expect(query.get('filter-equipment')).toBe('weight-bench');
    expect(readDiscovery(query, ['body-angle'])).toMatchObject({ facets: { equipment: ['weight-bench'] }, composition: { 'body-angle': 'feet-elevated' } });
    expect(resolveConfiguration(pushUp, readSelections(pushUp, query)).key).toBe(resolveConfiguration(pushUp, chosen).key);
    expect(writeDiscovery(query, emptyDiscovery()).get('tempo-concentric')).toBe('1');
  });

  it('reads published catalogue links without interpreting detail settings as filters', () => {
    const query = new URLSearchParams('equipment=barbell&muscle=chest');
    expect(readDiscovery(query, [], true).facets.equipment).toEqual(['barbell']);
    expect(readDiscovery(query, []).facets.equipment).toEqual([]);
    const updated = writeDiscovery(query, readDiscovery(query, [], true), true);
    expect(updated.get('equipment')).toBeNull();
    expect(updated.get('filter-equipment')).toBe('barbell');
  });
});

describe('configuration discovery', () => {
  it('combines equipment and body-angle filters over new configurations', () => {
    const state = emptyDiscovery();state.facets.equipment = ['push-up-handles'];state.composition['body-angle'] = 'feet-elevated';
    const choices = projectDiscoveryChoices(discovery, state);
    expect([...choices.get('equipment')!]).toEqual(['handles']);
    expect(choices.get('foot-support')).toEqual(new Set(['bench', 'ball']));
    expect(choices.get('laterality')).toContain('unilateral');
    expect(choices.get('execution')).toContain('explosive');
    const selected = { ...defaultSelections(pushUp), equipment: 'handles', 'foot-support': 'ball', laterality: 'unilateral', execution: 'explosive' };
    expect(resolveConfiguration(pushUp, selected).evidence).toEqual([]);
    expect(configurationMatchesDiscovery(discovery, state, selected)).toBe(true);
  });

  it('provides a base muscle map for every configurable exercise', () => {
    for (const definition of data.catalog.compositions) {
      const { baseMuscles, discovery } = tunerData(data, definition, 'de');
      expect(baseMuscles.primary, definition.id).not.toBe('unknown');
      expect(baseMuscles.secondary, definition.id).not.toBe('unknown');
      expect(Object.values(baseMuscles.regions), definition.id).toContain('primary');
      expect(discovery.base.muscle).toEqual(Object.keys(baseMuscles.regions));
    }
  });

  it('replaces the Muscle-up base only when specific muscle groups are known', () => {
    const { baseMuscles, discovery, facts } = tunerData(data, muscleUp, 'de');
    const custom = { ...defaultSelections(muscleUp), equipment: 'rings', 'hand-direction': 'neutral', resistance: 'band-assisted' };
    expect(resolveConfiguration(muscleUp, custom).evidence).toEqual([]);
    expect(baseMuscles.regions).toMatchObject({ lats: 'primary', chest: 'secondary' });
    const state = emptyDiscovery();
    state.facets.muscle = ['chest'];
    expect(configurationMatchesDiscovery(discovery, state, custom)).toBe(true);

    const rings = { ...custom, grip: 'false-grip', resistance: 'none' };
    expect(configurationMatchesDiscovery(discovery, state, rings)).toBe(false);
    state.facets.muscle = ['forearms'];
    expect(configurationMatchesDiscovery(discovery, state, rings)).toBe(true);
    expect(configurationMatchesDiscovery(discovery, state, custom)).toBe(false);
    expect(facts['muscle-up-strict-false-grip|gymnastic-rings']!.regions.forearms).toBe('secondary');
    expect(facts['muscle-up-strict-overhand|straight-bar-dip-belt']).toMatchObject(baseMuscles);
  });

  it('uses exercise muscles for new combinations while leaving difficulty unknown', () => {
    const state = emptyDiscovery();state.facets.equipment = ['push-up-handles'];state.facets.muscle = ['chest'];
    expect(projectDiscoveryChoices(discovery, state).get('equipment')).toContain('handles');
    state.facets.muscle = ['quads'];
    expect(projectDiscoveryChoices(discovery, state).size).toBe(0);
    state.facets.muscle = [];state.facets.level = ['beginner'];
    expect(projectDiscoveryChoices(discovery, state).size).toBe(0);
    state.facets.level = [];state.facets.review = ['unreviewed'];
    expect(projectDiscoveryChoices(discovery, state).get('equipment')).toContain('handles');
  });

  it('recognises declared technique without copying the old unknown classification', () => {
    const state = emptyDiscovery();state.facets.execution = ['controlled'];
    expect(projectDiscoveryChoices(discovery, state).get('execution')).toEqual(new Set(['controlled']));
    expect(data.variants.get('push-up')!.execution).toBe('unknown');
  });

  it('keeps unclassified support unknown when filtering presets by equipment', () => {
    const partial = pushUp.presets.find((preset) => preset.variantId === 'push-up-incline')!;
    const state = emptyDiscovery();state.facets.equipment = ['none'];
    expect(presetMatchesDiscovery(discovery, state, partial)).toBe(false);
    state.facets.equipment = ['unknown'];
    expect(presetMatchesDiscovery(discovery, state, partial)).toBe(true);
  });

  it('searches possible configurations rather than only named presets', () => {
    const state = emptyDiscovery();state.q = 'band';
    const model = tunerData(data, muscleUp, 'en').discovery;
    const choices = projectDiscoveryChoices(model, state);
    expect(choices.get('execution')).toContain('kipping');
    expect(choices.get('resistance')).toEqual(new Set(['band-assisted']));
  });

  it('finds overhand on rings and false grip on a bar independently of named presets', () => {
    const model = tunerData(data, muscleUp, 'en').discovery;
    const state = emptyDiscovery();
    state.facets = { equipment: ['gymnastic-rings'], grip: ['overhand'] };
    expect(projectDiscoveryChoices(model, state).get('grip')).toEqual(new Set(['regular', 'false-grip']));
    state.facets = { equipment: ['straight-bar'], grip: ['composition:muscle-up/grip/false-grip'] };
    expect(projectDiscoveryChoices(model, state).get('hand-direction')).toContain('neutral');
  });

  it('labels configuration-specific facet values for the shared sidebar', () => {
    const groups = filterGroups('en', data);
    expect(groups.find((group) => group.key === 'range')!.options).toContainEqual({ value: 'composition:push-up/range/standard', label: 'Standard push-up' });
    expect(groups.find((group) => group.key === 'grip')!.options).toContainEqual({ value: 'composition:muscle-up/grip/false-grip', label: 'False grip' });
  });
});
