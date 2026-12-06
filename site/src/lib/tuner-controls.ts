import { optionAvailable, type ChoiceTuner, type Selections } from '../../../lib/model/composition.ts';

export function visibleTunerOptions(tuner: ChoiceTuner, selections: Selections, projection?: Map<string, Set<string>>) {
  return tuner.options.filter((option) => optionAvailable(option, selections) && (!projection || projection.get(tuner.id)?.has(option.id)));
}

export function hasTunerChoice(tuner: ChoiceTuner, selections: Selections, options: ReturnType<typeof visibleTunerOptions>) {
  return options.length > 1 || (options.length === 1 && selections[tuner.id] !== options[0]!.id);
}
