import { defaultSelections, optionAvailable, type CompositionDefinition, type Selections } from '../../../lib/model/composition.ts';

export const SPLIT_SQUAT = 'split-squat';
export const splitStances = ['side', 'front'] as const;
export type SplitStance = typeof splitStances[number];

export function splitStance(foot: Selections[string] | undefined) {
  return foot === 'side' ? 'side' : 'front';
}

export function splitStanceMemory(definition: CompositionDefinition) {
  const saved = new Map<SplitStance, Selections>();
  return {
    remember(selections: Selections) {
      saved.set(splitStance(selections['rear-foot']), selections);
    },
    switchTo(stance: SplitStance, current: Selections): Selections {
      const previous = saved.get(stance);
      if (previous) return previous;
      const next = { ...defaultSelections(definition), ...current };
      next['rear-foot'] = stance === 'side' ? 'side' : 'floor';
      for (const tuner of definition.tuners) {
        if (tuner.type !== 'choice') continue;
        const option = tuner.options.find(item => item.id === next[tuner.id]);
        if (!option || !optionAvailable(option, next)) next[tuner.id] = tuner.default;
      }
      return next;
    },
  };
}
