import { presetSelections, resolveConfiguration, type CompositionDefinition } from '../../../lib/model/composition.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import type { TunerFacts } from './tuner-data.ts';
import { TUNER_UI } from './tuner-ui.ts';
import type { Locale } from './i18n.ts';

export interface PresetChoice {
  index: number;
  indices: number[];
  key: string;
  name: LocalizedText;
  qualifiers: LocalizedText[];
}
const SEPARATOR = ' · ';

export function presetChoices(definition: CompositionDefinition, facts: Record<string, TunerFacts>): PresetChoice[] {
  const choices = new Map<string, PresetChoice>();
  definition.presets.forEach((preset, index) => {
    const key = resolveConfiguration(definition, presetSelections(definition, preset)).key;
    const identity = JSON.stringify([key, Object.entries(preset.filterValues ?? {}).sort()]);
    const previous = choices.get(identity);
    if (previous) { previous.indices.push(index); return; }
    choices.set(identity, { index, indices: [index], key, name: facts[`${preset.variantId}|${preset.setupId}`]!.name, qualifiers: [] });
  });
  const rows = [...choices.values()];
  for (const choice of rows) {
    const siblings = rows.filter((other) => Object.entries(choice.name).some(([locale, name]) => other.name[locale as Locale] === name));
    if (siblings.length < 2) continue;
    const preset = definition.presets[choice.index]!;
    for (const tuner of definition.tuners) {
      if (tuner.type !== 'choice') continue;
      if (new Set(siblings.map((sibling) => definition.presets[sibling.index]!.selections[tuner.id] ?? null)).size < 2) continue;
      const option = tuner.options.find((option) => option.id === preset.selections[tuner.id]);
      if (tuner.emptyOption !== undefined && option?.id === tuner.emptyOption) continue;
      choice.qualifiers.push(option?.name ?? { en: TUNER_UI.unspecifiedPreset.en.replace('{name}', tuner.name.en), de: TUNER_UI.unspecifiedPreset.de.replace('{name}', tuner.name.de ?? tuner.name.en) });
    }
    for (const filter of definition.filters ?? []) {
      if (new Set(siblings.map((sibling) => definition.presets[sibling.index]!.filterValues?.[filter.id] ?? null)).size < 2) continue;
      const option = filter.options.find((option) => option.id === preset.filterValues?.[filter.id]);
      if (option) choice.qualifiers.push(option.name);
    }
  }
  return rows;
}

export function presetLabel(choice: PresetChoice, locale: Locale, english = false): string {
  return [choice.name, ...choice.qualifiers].map((value) => english ? value.en : value[locale] ?? value.en).join(SEPARATOR);
}
