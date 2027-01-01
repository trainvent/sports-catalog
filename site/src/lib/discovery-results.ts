import { type CompositionPreset, configurationQuery, defaultSelections, resolveConfiguration } from '../../../lib/model/composition.ts';
import { configurationMatchesDiscovery, presetDiscoveryKey, facetsMatch, presetMatchesDiscovery, projectDiscoveryChoices, projectDiscoveryScope, type ConfigurationDiscovery, type DiscoveryFacets, type DiscoveryScope, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';

export interface DiscoveryCandidate {
  variantId: string;
  facets: DiscoveryFacets;
  text: string;
}

export type ExerciseDiscovery = { composition: ConfigurationDiscovery } | { candidates: DiscoveryCandidate[] };

export function matchingPresetQuery(model: ExerciseDiscovery, state: DiscoveryState) {
  if (!('composition' in model)) return '';
  const data = model.composition;
  const { definition } = data;
  const terms = searchTokens(state.q).join(' ');
  if (!terms && !Object.values(state.facets).some(values => values?.length) && !Object.values(state.composition).some(Boolean)) return '';
  const defaults = defaultSelections(definition);
  const current = resolveConfiguration(definition, defaults);
  const matches = (preset: CompositionPreset) => presetMatchesDiscovery(data, state, preset)
    && resolveConfiguration(definition, preset.selections).permitted;
  const exact = terms && definition.presets.find(preset =>
    data.evidence[presetDiscoveryKey(preset)]?.names?.some(name => searchTokens(name).join(' ') === terms) && matches(preset));
  if (exact && !current.evidence.includes(exact)) return configurationQuery(definition, exact.selections);
  if (configurationMatchesDiscovery(data, state, defaults)) return '';
  const match = definition.presets.find(matches);
  return match ? configurationQuery(definition, match.selections) : '';
}

export function matchesExerciseDiscovery(model: ExerciseDiscovery, state: DiscoveryState): boolean {
  if ('composition' in model) return projectDiscoveryChoices(model.composition, state).size > 0 || model.composition.definition.presets.some((preset) => presetMatchesDiscovery(model.composition, state, preset));
  if (Object.values(state.composition).some(Boolean)) return false;
  const terms = searchTokens(state.q);
  return model.candidates.some((candidate) => facetsMatch(candidate.facets, state.facets) && matchesSearch(candidate.text, terms));
}

export function availableExerciseDiscovery(model: ExerciseDiscovery, state: DiscoveryState): DiscoveryScope {
  if ('composition' in model) return projectDiscoveryScope(model.composition, state);
  const facets: DiscoveryFacets = {};
  if (!Object.values(state.composition).some(Boolean)) {
    const terms = searchTokens(state.q);
    for (const candidate of model.candidates) {
      if (!matchesSearch(candidate.text, terms)) continue;
      for (const key of Object.keys(candidate.facets) as (keyof DiscoveryFacets)[]) {
        if (facetsMatch(candidate.facets, { ...state.facets, [key]: [] })) facets[key] = [...new Set([...(facets[key] ?? []), ...candidate.facets[key]!])];
      }
    }
  }
  return { facets, composition: {} };
}

export function prepareExerciseDiscovery(model: ExerciseDiscovery): ExerciseDiscovery {
  if ('composition' in model) return model;
  return { candidates: model.candidates.map((candidate) => ({ ...candidate, text: prepareSearch(candidate.text) })) };
}

export function mergeDiscoveryScopes(scopes: DiscoveryScope[]): DiscoveryScope {
  const result: DiscoveryScope = { facets: {}, composition: {} };
  for (const scope of scopes) {
    for (const key of Object.keys(scope.facets) as (keyof DiscoveryFacets)[]) result.facets[key] = [...new Set([...(result.facets[key] ?? []), ...scope.facets[key]!])];
    for (const [id, values] of Object.entries(scope.composition)) result.composition[id] = [...new Set([...(result.composition[id] ?? []), ...values])];
  }
  return result;
}
