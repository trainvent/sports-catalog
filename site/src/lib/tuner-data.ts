import type { CompositionCategory, CompositionDefinition } from '../../../lib/model/composition.ts';
import type { LocalizedList, LocalizedText, Muscles, ReviewStatus } from '../../../lib/model/types.ts';
import { patternFacet } from '../../../lib/model/movement.ts';
import { resolveInstructions, resolveMetadata } from '../../../lib/model/resolve.ts';
import type { ConfigurationDiscovery } from '../../../lib/model/discovery.ts';
import type { SiteData } from './catalog.ts';
import { regionStates } from './format.ts';
import { path, t, type Locale } from './i18n.ts';
import { SPLIT_SQUAT } from './split-stance.ts';
import { movedSquatPreset, SISSY_SQUAT, SIT_SQUAT, squatSearchTerms } from './squat-family.ts';
import { SPLIT_FOOT_POSITION, TUNER_UI, tunerLabels } from './tuner-ui.ts';
import { presetChoices, type PresetChoice } from './tuner-presets.ts';
import { pairDisplayName } from '../../../lib/model/display-names.ts';

interface MuscleProfile {
  primary: Muscles;
  secondary: Muscles;
  regions: Record<string, 'primary' | 'secondary'>;
}

function muscleProfile(data: SiteData, primary: Muscles, secondary: Muscles): MuscleProfile {
  if (Array.isArray(primary) && Array.isArray(secondary)) secondary = secondary.filter(id => !primary.includes(id));
  return { primary, secondary, regions: Object.fromEntries(regionStates(data, primary, secondary)) };
}

export interface TunerFacts extends MuscleProfile {
  name: LocalizedText;
  setup: LocalizedText;
  reviewStatus: ReviewStatus;
  instructions: LocalizedList | null;
  href: string;
}

export interface TunerPayload {
  definition: CompositionDefinition;
  locale: Locale;
  exerciseName: LocalizedText;
  baseMuscles: MuscleProfile;
  categories: Record<CompositionCategory, LocalizedText>;
  facts: Record<string, TunerFacts>;
  muscles: Record<string, LocalizedText>;
  labels: { unknownMuscles: string; primary: string; secondary: string; unreviewed: string };
  discovery: ConfigurationDiscovery;
  presets: PresetChoice[];
}

function displayDefinition(data: SiteData, definition: CompositionDefinition): CompositionDefinition {
  if (definition.id !== SPLIT_SQUAT && definition.id !== SISSY_SQUAT && definition.id !== 'planche') return definition;
  const display = structuredClone(definition);
  for (const tuner of display.tuners) {
    if (tuner.type !== 'choice') continue;
    if (tuner.id === 'rear-foot') {
      tuner.name = SPLIT_FOOT_POSITION.heading;
      tuner.toggleDefault = true;
    }
    for (const option of tuner.options) {
      if (tuner.id === 'equipment' && option.equipmentIds?.length === 1 && !option.name.de) {
        const name = data.equipment.get(option.equipmentIds[0]!)?.name;
        if (name?.en === option.name.en) option.name = name;
      }
      if (tuner.id === 'rear-foot') option.name.de = SPLIT_FOOT_POSITION.options[option.id];
      if (tuner.id === 'execution') option.name = data.terms.get(option.id)?.name ?? option.name;
      if (tuner.id === 'load-device') option.name = option.id === 'none'
        ? TUNER_UI.bodyweight : data.equipment.get(option.equipmentIds?.[0] ?? '')?.name ?? option.name;
    }
  }
  return display;
}

export function tunerData(data: SiteData, source: CompositionDefinition, locale: Locale): TunerPayload {
  const definition = displayDefinition(data, source);
  const facts: Record<string, TunerFacts> = {};
  const exercise = data.exercises.get(definition.id)!;
  const limb = definition.tuners.find(tuner => tuner.category === 'laterality');
  const baseMuscles = muscleProfile(data, exercise.primaryMuscles ?? 'unknown', exercise.secondaryMuscles ?? 'unknown');
  for (const preset of definition.presets) {
    const variant = data.variants.get(preset.variantId)!;
    const pair = variant.setups.find((pair) => pair.setupId === preset.setupId)!;
    const setup = data.setups.get(preset.setupId)!;
    const meta = resolveMetadata(exercise, variant, pair);
    facts[`${preset.variantId}|${preset.setupId}`] = {
      name: pairDisplayName(`${preset.variantId}|${preset.setupId}`, variant.name),
      setup: setup.name,
      reviewStatus: definition.reviewStatus === 'reviewed' && variant.reviewStatus === 'reviewed' && pair.reviewStatus === 'reviewed' ? 'reviewed' : 'unreviewed',
      ...muscleProfile(data,
        meta.primaryMuscles.value === 'unknown' ? baseMuscles.primary : meta.primaryMuscles.value,
        meta.secondaryMuscles.value === 'unknown' ? baseMuscles.secondary : meta.secondaryMuscles.value),
      instructions: resolveInstructions(exercise, variant).value,
      href: path(locale, 'variants', variant.id),
    };
  }
  const translated = (key: Parameters<typeof t>[1]): LocalizedText => ({ en: t('en', key), ...(locale === 'de' ? { de: t('de', key) } : {}) });
  const retiredNames = data.catalog.exercises.filter((entry) => entry.status === 'deprecated' && entry.replacedBy?.includes(exercise.id)
    && !definition.presets.some(preset => preset.variantId === entry.id) && !movedSquatPreset(data, entry.id)).flatMap((entry) => Object.values(entry.name));
  const discovery: ConfigurationDiscovery = {
    definition,
    base: { pattern: patternFacet(exercise.id), level: ['unknown'], review: [definition.reviewStatus], muscle: Object.keys(baseMuscles.regions) },
    text: [...Object.values(exercise.name), ...Object.values(exercise.aliases ?? {}).flat(), ...retiredNames, ...squatSearchTerms(exercise.id)].join(' '),
    evidence: Object.fromEntries(definition.presets.map((preset) => {
      const key = `${preset.variantId}|${preset.setupId}`;
      const value = facts[key]!;
      const variant = data.variants.get(preset.variantId)!;
      const pair = variant.setups.find((pair) => pair.setupId === preset.setupId)!;
      const metadata = resolveMetadata(exercise, variant, pair);
      const names = Object.values(value.name);
      if (variant.id === SIT_SQUAT) names.push(value.name.en + 's');
      return [key, {
        facets: { level: [metadata.level.value], review: [value.reviewStatus], muscle: Object.keys(value.regions) },
        names,
        text: [...names, ...Object.values(value.setup)].join(' '),
      }];
    })),
  };
  return {
    definition, locale, exerciseName: exercise.name, baseMuscles, facts, discovery, presets: presetChoices(definition, facts),
    categories: {
      equipment: translated('filter.equipment'), execution: translated('filter.execution'), range: translated('filter.range'),
      grip: translated('filter.grip'), resistance: translated('filter.resistance'), load: TUNER_UI.weight,
      laterality: limb ? tunerLabels(limb)?.heading ?? limb.name : TUNER_UI.laterality, tempo: TUNER_UI.tempo,
    },
    muscles: Object.fromEntries(data.catalog.vocabulary.muscles.map((muscle) => [muscle.id, muscle.name])),
    labels: { unknownMuscles: t(locale, 'muscles.unknown'), primary: t(locale, 'muscles.primary'), secondary: t(locale, 'muscles.secondary'), unreviewed: t(locale, 'review.draftNote') },
  };
}
