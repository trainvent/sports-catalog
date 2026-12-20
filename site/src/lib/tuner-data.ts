import type { CompositionCategory, CompositionDefinition } from '../../../lib/model/composition.ts';
import type { LocalizedList, LocalizedText, Muscles, ReviewStatus } from '../../../lib/model/types.ts';
import { forceFrom, resolveInstructions, resolveMetadata } from '../../../lib/model/resolve.ts';
import type { ConfigurationDiscovery } from '../../../lib/model/discovery.ts';
import type { SiteData } from './catalog.ts';
import { regionStates } from './format.ts';
import { path, t, type Locale } from './i18n.ts';
import { TUNER_UI } from './tuner-ui.ts';
import { presetChoices, type PresetChoice } from './tuner-presets.ts';
import { pairDisplayName } from '../../../lib/model/display-names.ts';

export interface TunerFacts {
  name: LocalizedText;
  setup: LocalizedText;
  reviewStatus: ReviewStatus;
  primary: Muscles;
  secondary: Muscles;
  regions: Record<string, 'primary' | 'secondary'>;
  instructions: LocalizedList | null;
  href: string;
}

export interface TunerPayload {
  definition: CompositionDefinition;
  locale: Locale;
  exerciseName: LocalizedText;
  categories: Record<CompositionCategory, LocalizedText>;
  facts: Record<string, TunerFacts>;
  muscles: Record<string, LocalizedText>;
  labels: { unknownMuscles: string; primary: string; secondary: string; unreviewed: string };
  discovery: ConfigurationDiscovery;
  presets: PresetChoice[];
}

export function tunerData(data: SiteData, definition: CompositionDefinition, locale: Locale): TunerPayload {
  const facts: Record<string, TunerFacts> = {};
  const exercise = data.exercises.get(definition.id)!;
  for (const preset of definition.presets) {
    const variant = data.variants.get(preset.variantId)!;
    const pair = variant.setups.find((pair) => pair.setupId === preset.setupId)!;
    const setup = data.setups.get(preset.setupId)!;
    const meta = resolveMetadata(exercise, variant, pair);
    facts[`${preset.variantId}|${preset.setupId}`] = {
      name: pairDisplayName(`${preset.variantId}|${preset.setupId}`, variant.name),
      setup: setup.name,
      reviewStatus: definition.reviewStatus === 'reviewed' && variant.reviewStatus === 'reviewed' && pair.reviewStatus === 'reviewed' ? 'reviewed' : 'unreviewed',
      primary: meta.primaryMuscles.value,
      secondary: meta.secondaryMuscles.value,
      regions: Object.fromEntries(regionStates(data, meta.primaryMuscles.value, meta.secondaryMuscles.value)),
      instructions: resolveInstructions(exercise, variant).value,
      href: path(locale, 'variants', variant.id),
    };
  }
  const translated = (key: Parameters<typeof t>[1]): LocalizedText => ({ en: t('en', key), ...(locale === 'de' ? { de: t('de', key) } : {}) });
  const force = forceFrom(exercise.balance, exercise.static);
  const retiredNames = data.catalog.exercises.filter((entry) => entry.status === 'deprecated' && entry.replacedBy?.includes(exercise.id)).flatMap((entry) => Object.values(entry.name));
  const discovery: ConfigurationDiscovery = {
    definition,
    base: { force: force.filters.length ? force.filters : ['unknown'], level: ['unknown'], review: [definition.reviewStatus], muscle: [...regionStates(data, exercise.primaryMuscles ?? 'unknown', exercise.secondaryMuscles ?? 'unknown').keys()] },
    text: [...Object.values(exercise.name), ...Object.values(exercise.aliases ?? {}).flat(), ...retiredNames].join(' '),
    evidence: Object.fromEntries(definition.presets.map((preset) => {
      const key = `${preset.variantId}|${preset.setupId}`;
      const value = facts[key]!;
      const variant = data.variants.get(preset.variantId)!;
      const pair = variant.setups.find((pair) => pair.setupId === preset.setupId)!;
      const metadata = resolveMetadata(exercise, variant, pair);
      return [key, { facets: { force: metadata.force.filters.length ? metadata.force.filters : ['unknown'], level: [metadata.level.value], review: [value.reviewStatus], muscle: Object.keys(value.regions) }, text: [...Object.values(value.name), ...Object.values(value.setup)].join(' ') }];
    })),
  };
  return {
    definition, locale, exerciseName: exercise.name, facts, discovery, presets: presetChoices(definition, facts),
    categories: {
      equipment: translated('filter.equipment'), execution: translated('filter.execution'), range: translated('filter.range'),
      grip: translated('filter.grip'), resistance: translated('filter.resistance'), load: TUNER_UI.weight, laterality: TUNER_UI.laterality, tempo: TUNER_UI.tempo,
    },
    muscles: Object.fromEntries(data.catalog.vocabulary.muscles.map((muscle) => [muscle.id, muscle.name])),
    labels: { unknownMuscles: t(locale, 'muscles.unknown'), primary: t(locale, 'muscles.primary'), secondary: t(locale, 'muscles.secondary'), unreviewed: t(locale, 'review.draftNote') },
  };
}
