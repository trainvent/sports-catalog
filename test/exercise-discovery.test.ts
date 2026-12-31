import { expect, it } from 'vitest';
import { emptyDiscovery, exerciseFiltersEnabled, projectDiscoveryScope, readDiscovery, scopedDiscovery, writeDiscovery, writeExerciseFilters } from '../lib/model/discovery.ts';
import { movementProfile } from '../lib/model/movement.ts';
import { defaultSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { exerciseDiscovery, exerciseDiscoveryScope } from '../site/src/lib/exercise-discovery.ts';
import { matchesExerciseDiscovery } from '../site/src/lib/discovery-results.ts';
import { presetChoices, presetLabel } from '../site/src/lib/tuner-presets.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';

const data = await siteData();
const definition = data.catalog.compositions.find((definition) => definition.id === 'push-up')!;
const payload = tunerData(data, definition, 'en');

it('assigns every active configuration and imported setup to its primary movement pattern', () => {
  for (const { id, status } of data.index) {
    if (status !== 'active') continue;
    const model = exerciseDiscovery(data, id);
    const expected = [movementProfile(id)!.primary];
    if ('composition' in model) {
      expect(model.composition.base.pattern, id).toEqual(expected);
      for (const evidence of Object.values(model.composition.evidence)) expect(evidence.facets.pattern).toBeUndefined();
    } else {
      expect(model.candidates.length, id).toBeGreaterThan(0);
      for (const candidate of model.candidates) expect(candidate.facets.pattern, id).toEqual(expected);
    }
  }
});

it('combines pattern choices with equipment and preserves them in links', () => {
  const query = new URLSearchParams('filter-pattern=squat,push&filter-equipment=barbell');
  const state = readDiscovery(query, []);
  const matches = (id: string) => matchesExerciseDiscovery(exerciseDiscovery(data, id), state);
  expect(matches('squat')).toBe(true);
  expect(matches('fedb-jefferson-squats')).toBe(true);
  expect(matches('bench-press')).toBe(true);
  expect(matches('shrimp-squat')).toBe(false);
  expect(matches('fedb-barbell-side-split-squat')).toBe(false);
  expect(readDiscovery(writeDiscovery(new URLSearchParams(), state), [])).toEqual(state);
  state.facets.pattern = ['lunge'];
  expect(matches('fedb-barbell-side-split-squat')).toBe(true);
  expect(matches('split-squat')).toBe(false);
});

it('hides sidebar facts unavailable under other filters while retaining alternatives in the same group', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['weight-plate'];
  const scope = projectDiscoveryScope(payload.discovery, state);
  expect(scope.facets.level).toEqual(['unknown']);
  expect(scope.facets.muscle).toContain('chest');
  expect(scope.facets.resistance).toEqual(['weight-plate:resisting']);
  expect(scope.facets.equipment).toContain('weighted-vest');
  expect(state.facets.equipment).toEqual(['weight-plate']);
});

it('projects custom sidebar options under combined equipment and body-angle filters', () => {
  const state = emptyDiscovery();
  state.facets.equipment = ['none'];
  state.composition['body-angle'] = 'level';
  const scope = projectDiscoveryScope(payload.discovery, state);
  expect(scope.composition['body-angle']).toEqual(['level']);
  expect(scope.facets.equipment).toContain('push-up-handles');
  expect(scope.facets.equipment).not.toContain('weight-bench');
  expect(scope.facets.equipment).toContain('none');
});

it('derives exercise discovery from its configurations and facts', () => {
  const scope = exerciseDiscoveryScope(data, 'push-up');
  expect(scope.facets.equipment).toContain('push-up-handles');
  expect(scope.facets.equipment).toContain('weight-plate');
  expect(scope.facets.equipment).not.toContain('barbell');
  expect(scope.facets.muscle).toContain('chest');
  expect(scope.facets.muscle).not.toContain('quads');
  expect(scope.facets.pattern).toEqual([]);
  expect(scope.facets.execution).toEqual(expect.arrayContaining(['controlled', 'explosive']));
  expect(scope.facets.execution).not.toContain('kipping');
  expect(scope.facets.level).not.toContain('unknown');
  expect(scope.composition['body-angle']).toContain('feet-elevated');
  expect(exerciseDiscoveryScope(data, 'muscle-up').composition['body-angle']).toBeUndefined();
});

it('ignores out-of-scope filters without mutating saved catalogue state', () => {
  const saved = emptyDiscovery();
  saved.facets.equipment = ['barbell', 'push-up-handles'];
  saved.facets.muscle = ['quads', 'chest'];
  saved.facets.pattern = ['pull'];
  const before = structuredClone(saved);
  const scoped = scopedDiscovery(saved, exerciseDiscoveryScope(data, 'push-up'));
  expect(scoped.facets.equipment).toEqual(['push-up-handles']);
  expect(scoped.facets.muscle).toEqual(['chest']);
  expect(scoped.facets.pattern).toEqual([]);
  expect(saved).toEqual(before);
});

it('persists filter bypass separately from settings and saved filters', () => {
  const query = new URLSearchParams('equipment=handles&filter-equipment=barbell&tempo-concentric=2');
  const bypass = writeExerciseFilters(query, false);
  expect(exerciseFiltersEnabled(bypass)).toBe(false);
  expect(bypass.get('equipment')).toBe('handles');
  expect(bypass.get('filter-equipment')).toBe('barbell');
  expect(bypass.get('tempo-concentric')).toBe('2');
  expect(writeExerciseFilters(bypass, true).toString()).toBe(query.toString());
});

it('gives same-named presets distinct setup labels without inventing unknown support', () => {
  const labels = payload.presets.map((choice) => presetLabel(choice, 'en'));
  expect(new Set(labels).size).toBe(labels.length);
  expect(labels).toContain('Push-up · Floor');
  expect(labels).toContain('Push-up · Suspension trainer');
  expect(labels).toContain('Decline push-up · Bench');
  expect(labels).toContain('Decline push-up · Foot support unspecified');
  const partial = payload.presets.find((choice) => presetLabel(choice, 'en').includes('Foot support unspecified'))!;
  expect(definition.presets[partial.index]!.selections['foot-support']).toBeUndefined();
});

it('merges identical preset selections for display while preserving source references', () => {
  const duplicated = { ...definition, presets: [...definition.presets, definition.presets[0]!] };
  const choices = presetChoices(duplicated, payload.facts);
  expect(choices.length).toBe(payload.presets.length);
  expect(choices[0]!.indices).toEqual([0, definition.presets.length]);
  expect(duplicated.presets.length).toBe(definition.presets.length + 1);
  expect(choices.find((choice) => choice.key === resolveConfiguration(definition, defaultSelections(definition)).key)).toBeDefined();
});

it('scopes legacy exercises without borrowing another family’s custom filters', () => {
  const scope = exerciseDiscoveryScope(data, 'biceps-curl');
  expect(scope.composition).toEqual({});
  expect(scope.facets.muscle).toContain('biceps');
  expect(scope.facets.equipment).not.toContain('push-up-handles');
});
