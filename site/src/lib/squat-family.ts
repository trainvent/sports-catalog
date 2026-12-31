import { configurationQuery, defaultSelections, resolveConfiguration } from '../../../lib/model/composition.ts';
import { configurationMatchesDiscovery, presetMatchesDiscovery, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { matchesExerciseDiscovery, type ExerciseDiscovery } from './discovery-results.ts';

export const SQUAT = 'squat';
export const squatVariations = [
  { id: SQUAT, label: 'Standard' },
  { id: 'split-squat', label: 'Split' },
  { id: 'pistol-squat', label: 'Pistol' },
  { id: 'shrimp-squat', label: 'Shrimp' },
];

export const isSquat = (id: string) => squatVariations.some(member => member.id === id);
export const isCatalogueEntry = (id: string) => id === SQUAT || !isSquat(id);

export function matchingSquats(models: Record<string, ExerciseDiscovery>, state: DiscoveryState) {
  return squatVariations.filter(({ id }) => matchesExerciseDiscovery(models[id]!, state));
}

export function squatSearchQuery(model: ExerciseDiscovery, state: DiscoveryState) {
  if (!state.q || !('composition' in model)) return '';
  const { definition } = model.composition;
  if (configurationMatchesDiscovery(model.composition, state, defaultSelections(definition))) return '';
  const match = definition.presets.find(preset => presetMatchesDiscovery(model.composition, state, preset)
    && resolveConfiguration(definition, preset.selections).permitted);
  return match ? configurationQuery(definition, match.selections) : '';
}
