import { optionAvailable, resolveConfiguration, type CompositionDefinition, type ChoiceTuner, type Selections, type ConfigurationProblem, type Tuner } from '../../../lib/model/composition.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import { EXPLOSIVE_PULL_UP_TEMPO, STANDARD_TEMPO } from '../../../lib/model/planning-time.ts';
import { TUNER_UI } from './tuner-ui.ts';

export function tempoDefaults(exerciseId: string, selections: Selections): Record<string, number> {
  const tempo = exerciseId === 'pull-up' && selections.execution === 'explosive' && selections['pull-target'] !== 'highest'
    ? EXPLOSIVE_PULL_UP_TEMPO : STANDARD_TEMPO;
  return { 'tempo-concentric': tempo.concentric, 'tempo-eccentric': tempo.eccentric };
}

export const tempoLabels: Record<string, LocalizedText> = {
  'tempo-concentric': TUNER_UI.concentric,
  'tempo-eccentric': TUNER_UI.eccentric,
};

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

export const visibleTunerOptions = (tuner: ChoiceTuner) => tuner.options.filter(option =>
  option.id !== tuner.emptyOption && (tuner.id !== 'rear-foot' || !!option.equipmentIds?.length));

export function tunerFieldState(tuner: Tuner, selections: Selections, active: ReadonlySet<string>) {
  const disabled = !active.has(tuner.id) && (tuner.type !== 'choice' || tuner.id === 'load-hand-use');
  return { disabled, value: disabled ? null : selections[tuner.id] };
}

const COUNTERWEIGHT_DEFAULT_KG = 5;

export function applyTunerWeightDefaults(definition: CompositionDefinition, selections: Selections, previous?: Selections): Selections {
  const active = new Set(resolveConfiguration(definition, selections).activeTuners.map(tuner => tuner.id));
  const previouslyActive = new Set(previous ? resolveConfiguration(definition, previous).activeTuners.map(tuner => tuner.id) : []);
  return Object.fromEntries(definition.tuners.map(tuner => {
    let value = selections[tuner.id] ?? null;
    if (tuner.type === 'kilograms' && !active.has(tuner.id)) value = null;
    else if (definition.id === 'pistol-squat' && tuner.id === 'counterweight-kg' && value === null && !previouslyActive.has(tuner.id)) value = COUNTERWEIGHT_DEFAULT_KG;
    return [tuner.id, value];
  }));
}

function warningText(template: LocalizedText, values: Record<string, LocalizedText>): LocalizedText {
  const render = (locale: 'en' | 'de') => Object.entries(values).reduce((text, [key, value]) =>
    text.replace(`{${key}}`, value[locale] ?? value.en), template[locale] ?? template.en);
  return { en: render('en'), de: render('de') };
}

export function tunerProblemText(definition: CompositionDefinition, selections: Selections, problem: ConfigurationProblem): LocalizedText {
  const tuner = definition.tuners.find(tuner => tuner.id === problem.tunerId)!;
  const option = tuner.type === 'choice' ? tuner.options.find(option => option.id === selections[tuner.id]) : undefined;
  const failed = (conditions: typeof tuner.when) => conditions?.find(condition => !condition.values.includes(String(selections[condition.tunerId])));
  const condition = failed(option?.requires);
  const dependency = condition && definition.tuners.find(tuner => tuner.id === condition.tunerId);
  const other = dependency?.type === 'choice' ? dependency.options.find(option => option.id === selections[dependency.id]) : undefined;
  if (problem.kind === 'incompatible' && option && other) return warningText(TUNER_UI.conflict, { choice: option.name, other: other.name });
  const prerequisite = failed(tuner.when);
  const requiredTuner = prerequisite && definition.tuners.find(tuner => tuner.id === prerequisite.tunerId);
  if (option && prerequisite && requiredTuner?.type === 'choice') {
    const choices = requiredTuner.options.filter(option => prerequisite.values.includes(option.id));
    const required = { en: choices.map(option => option.name.en).join(' / '), de: choices.map(option => option.name.de ?? option.name.en).join(' / ') };
    return warningText(TUNER_UI.requires, { choice: option.name, required });
  }
  const template = problem.explanation ?? (problem.kind === 'missing' ? TUNER_UI.choose : problem.kind === 'invalid' ? TUNER_UI.invalid : TUNER_UI.incompatible);
  return warningText(template, { name: tempoLabels[tuner.id] ?? tuner.name });
}
