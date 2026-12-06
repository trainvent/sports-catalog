import { optionAvailable, type ChoiceTuner, type Selections } from '../../../lib/model/composition.ts';

export function availableTunerOptions(tuner: ChoiceTuner, selections: Selections, projection?: Map<string, Set<string>>) {
  return tuner.options.filter((option) => optionAvailable(option, selections) && (!projection || projection.get(tuner.id)?.has(option.id)));
}
