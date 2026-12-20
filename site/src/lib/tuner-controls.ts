import { optionAvailable, resolveConfiguration, type CompositionDefinition, type ChoiceTuner, type Selections } from '../../../lib/model/composition.ts';

export function availableTunerOptions(tuner: ChoiceTuner, selections: Selections, projection?: Map<string, Set<string>>) {
  return tuner.options.filter((option) => optionAvailable(option, selections) && (!projection || projection.get(tuner.id)?.has(option.id)));
}

export function selectedTunerOption(tuner: ChoiceTuner, current: Selections[string], option: string): string | null {
  if (tuner.emptyOption !== undefined && current === option) return tuner.emptyOption;
  return tuner.toggleDefault && current === option ? tuner.default : option;
}

export function canDeselectTunerOption(tuner: ChoiceTuner, selections: Selections, option: string): boolean {
  return selections[tuner.id] === option && selectedTunerOption(tuner, selections[tuner.id]!, option) !== option;
}

export const visibleTunerOptions = (tuner: ChoiceTuner) => tuner.options.filter(option => option.id !== tuner.emptyOption);

export function tunerOptionDisabled(tuner: ChoiceTuner, selections: Selections, option: string, active: boolean, available: ReturnType<typeof availableTunerOptions>): boolean {
  return !canDeselectTunerOption(tuner, selections, option) && (!active || !available.some(candidate => candidate.id === option));
}

export function resetInactiveWeights(definition: CompositionDefinition, selections: Selections): Selections {
  const active = new Set(resolveConfiguration(definition, selections).activeTuners.map(tuner => tuner.id));
  return Object.fromEntries(definition.tuners.map(tuner => [tuner.id,
    tuner.type === 'kilograms' && !active.has(tuner.id) ? null : selections[tuner.id] ?? null,
  ]));
}
