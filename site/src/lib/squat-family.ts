import { configurationQuery, defaultSelections, resolveConfiguration } from '../../../lib/model/composition.ts';
import { configurationMatchesDiscovery, presetMatchesDiscovery, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { movementLabels } from '../../../lib/model/movement-labels.ts';
import { SPLIT_SQUAT } from './split-stance.ts';
import { LEG_USE, SQUAT_UI } from './tuner-ui.ts';
import type { SiteData } from './catalog.ts';
import type { Locale } from './i18n.ts';
import { matchesExerciseDiscovery, type ExerciseDiscovery } from './discovery-results.ts';

export const SQUAT = 'squat';
export const STEP_UP = 'fedb-single-leg-high-box-squat';
export const SIT_SQUAT = 'squat-sit';
export const SISSY_SQUAT = 'sissy-squat';
export const squatVariations = [
  { id: SQUAT, legs: 'both', form: 'parallel' },
  { id: SPLIT_SQUAT, legs: 'both', form: 'split' },
  { id: 'pistol-squat', legs: 'one', form: 'pistol' },
  { id: 'shrimp-squat', legs: 'one', form: 'shrimp' },
  { id: STEP_UP, legs: 'one', form: 'step-up' },
] as const;
export type SquatOption = (typeof squatVariations)[number];

function legLabel(option: SquatOption) {
  return LEG_USE.options[option.legs === 'one' ? 'unilateral' : 'bilateral'];
}

export function squatSummary(options: readonly SquatOption[], locale: Locale) {
  if (options.length === 1) return SQUAT_UI[options[0]!.form][locale];
  const labels = options.map(option => legLabel(option)[locale]);
  return [...new Set(labels)].join(' · ');
}

export function squatSearchTerms(id: string) {
  const option = squatVariations.find(item => item.id === id);
  if (!option) return [];
  return [...Object.values(legLabel(option)), ...Object.values(SQUAT_UI[option.form]),
    ...Object.values(movementLabels.squat), option.legs === 'one' ? 'single-leg one-legged' : 'two-legged'];
}

export function readSquat(query: URLSearchParams, initialId = SQUAT): SquatOption {
  const legs = query.get('legs');
  const form = query.get('form');
  return squatVariations.find(option => option.form === form && (!legs || legs === option.legs))
    ?? squatVariations.find(option => option.legs === legs)
    ?? squatVariations.find(option => option.id === initialId)
    ?? squatVariations[0];
}

export function squatQuery(id: string, configuration = '') {
  const query = new URLSearchParams(configuration);
  const option = squatVariations.find(item => item.id === id);
  if (option) {
    query.set('legs', option.legs);
    query.set('form', option.form);
  }
  return query.toString();
}

export const isSquat = (id: string) => squatVariations.some(member => member.id === id);
export const isCatalogueEntry = (id: string) => id === SQUAT || !isSquat(id);

// Keep direct links to named presets and former standalone entries on the configurator.
export function movedSquatPreset(data: SiteData, id: string) {
  const old = data.exercises.get(id);
  const source = data.variants.get(id);
  const variant = source?.status === 'deprecated' && source.replacedBy?.length === 1
    ? data.variants.get(source.replacedBy[0]!) : source;
  if (variant?.status !== 'active') return;
  const moved = old?.status === 'deprecated' && old.replacedBy?.includes(variant.exerciseId);
  const named = variant.id === SIT_SQUAT || variant.exerciseId === SISSY_SQUAT;
  if (!named && !(moved && isSquat(variant.exerciseId) && variant === source)) return;
  const definition = data.catalog.compositions.find(entry => entry.id === variant.exerciseId)!;
  const presets = definition.presets.filter(preset => preset.variantId === variant.id);
  if (presets.length !== 1 || !resolveConfiguration(definition, presets[0]!.selections).permitted) return;
  const query = configurationQuery(definition, presets[0]!.selections);
  return { exerciseId: definition.id, query: squatQuery(definition.id, query) };
}

export function matchingSquats(models: Record<string, ExerciseDiscovery>, state: DiscoveryState) {
  const matches = squatVariations.filter(({ id }) => matchesExerciseDiscovery(models[id]!, state));
  if (!state.q || matches.length < 2) return matches;
  // Retired names like “Single-Leg Split Squat” can also match a search for one leg.
  const terms = searchTokens(state.q);
  const direct = matches.filter(({ id }) => matchesSearch(prepareSearch(squatSearchTerms(id).join(' ')), terms));
  return direct.length ? direct : matches;
}

export function squatSearchQuery(model: ExerciseDiscovery, state: DiscoveryState) {
  if (!('composition' in model)) return '';
  const { definition } = model.composition;
  if (!state.q && definition.id !== SISSY_SQUAT && definition.id !== STEP_UP) return '';
  if (configurationMatchesDiscovery(model.composition, state, defaultSelections(definition))) return '';
  const match = definition.presets.find(preset => presetMatchesDiscovery(model.composition, state, preset)
    && resolveConfiguration(definition, preset.selections).permitted);
  return match ? configurationQuery(definition, match.selections) : '';
}
