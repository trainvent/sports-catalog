import { optionAvailable, type ChoiceTuner, type Selections } from '../../../lib/model/composition.ts';

export function visibleTunerOptions(tuner: ChoiceTuner, selections: Selections, projection?: Map<string, Set<string>>) {
  return tuner.options.filter((option) => optionAvailable(option, selections) && (!projection || projection.get(tuner.id)?.has(option.id)));
}

export function showTunerControl(tuner: ChoiceTuner, selections: Selections, options: ReturnType<typeof visibleTunerOptions>) {
  if (options.length !== 1) return options.length > 1;
  const option = options[0]!;
  return selections[tuner.id] !== option.id || (tuner.category === 'equipment' && Boolean(option.equipmentIds?.length));
}
