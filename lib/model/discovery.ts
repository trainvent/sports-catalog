import { matchesSearch, prepareSearch, searchTokens } from '../search.ts';
import { matchesCompositionFilters, presetMatchesFilters, resolveConfiguration, type CompositionDefinition, type CompositionPreset, type FilterSelections, type Selections } from './composition.ts';

export const DISCOVERY_GROUPS = ['equipment', 'pattern', 'level', 'execution', 'range', 'grip', 'resistance', 'review', 'muscle'] as const;
export type DiscoveryFacet = (typeof DISCOVERY_GROUPS)[number];
export type DiscoveryFacets = Partial<Record<DiscoveryFacet, string[]>>;
export interface DiscoveryState {
  q: string;
  facets: Partial<Record<DiscoveryFacet, string[]>>;
  composition: FilterSelections;
}

export const emptyDiscovery = (): DiscoveryState => ({ q: '', facets: {}, composition: {} });
const parameter = (key: string) => `filter-${key}`;

/** Catalogue fallback preserves links published before filters received their own namespace. */
export function readDiscovery(query: URLSearchParams, customIds: string[], catalogue = false): DiscoveryState {
  const read = (key: string) => query.get(parameter(key)) ?? (catalogue ? query.get(key) : null);
  return {
    q: read('q') ?? '',
    facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, (read(key) ?? '').split(',').filter(Boolean)])),
    composition: Object.fromEntries(customIds.map((id) => [id, read(id) || null])),
  };
}

export function writeDiscovery(query: URLSearchParams, state: DiscoveryState, catalogue = false): URLSearchParams {
  const result = new URLSearchParams(query);
  for (const key of [...result.keys()]) if (key.startsWith('filter-')) result.delete(key);
  if (catalogue) for (const key of ['q', 'force', ...DISCOVERY_GROUPS]) result.delete(key);
  if (state.q) result.set(parameter('q'), state.q);
  for (const key of DISCOVERY_GROUPS) if (state.facets[key]?.length) result.set(parameter(key), state.facets[key]!.join(','));
  for (const [id, value] of Object.entries(state.composition)) if (value) result.set(parameter(id), value);
  return result;
}

export function facetsMatch(facets: DiscoveryFacets, selected: DiscoveryState['facets']): boolean {
  return DISCOVERY_GROUPS.every((key) => !selected[key]?.length || selected[key]!.some((value) => facets[key]?.includes(value)));
}

export interface DiscoveryEvidence {
  names?: string[];
  facets: DiscoveryFacets;
  text: string;
}

export interface ConfigurationDiscovery {
  definition: CompositionDefinition;
  base: DiscoveryFacets;
  text: string;
  evidence: Record<string, DiscoveryEvidence>;
}

export const presetDiscoveryKey = (preset: CompositionPreset) => `${preset.variantId}|${preset.setupId}`;

function selectedFacets(data: ConfigurationDiscovery, selections: Selections): DiscoveryFacets {
  const facets: DiscoveryFacets = { ...data.base };
  const equipment = new Set<string>();
  let unknownEquipment = false;
  for (const tuner of data.definition.tuners) {
    if (tuner.type !== 'choice' || selections[tuner.id] === undefined) continue;
    const option = tuner.options.find((option) => option.id === selections[tuner.id]);
    if (!option && (tuner.category === 'equipment' || tuner.category === 'resistance')) unknownEquipment = true;
    if (tuner.category === 'equipment' && option?.equipmentIds === undefined) unknownEquipment = true;
    for (const id of option?.equipmentIds ?? []) equipment.add(id);
    for (const [key, values] of Object.entries(option?.facets ?? {})) {
      const facet = key as DiscoveryFacet;
      facets[facet] = [...new Set([...(facets[facet] ?? []), ...values])];
    }
  }
  facets.equipment = equipment.size ? [...equipment] : [unknownEquipment ? 'unknown' : 'none'];
  for (const key of ['execution', 'range', 'grip', 'resistance'] as const) if (!facets[key]?.length) facets[key] = ['unknown'];
  return facets;
}

function configuredText(data: ConfigurationDiscovery, selections: Selections): string {
  return [data.text, ...data.definition.tuners.flatMap((tuner) => tuner.type === 'choice' ? Object.values(tuner.options.find((option) => option.id === selections[tuner.id])?.name ?? {}) : [])].join(' ');
}

export function configurationMatchesDiscovery(data: ConfigurationDiscovery, state: DiscoveryState, input: Selections): boolean {
  const result = resolveConfiguration(data.definition, input);
  if (!result.permitted) return false;
  if (Object.entries(state.composition).some(([id, value]) => value && !data.definition.filters?.some((filter) => filter.id === id))) return false;
  if (!matchesCompositionFilters(data.definition, state.composition, result.selections)) return false;
  const exact = result.evidence[0];
  const evidence = exact ? data.evidence[presetDiscoveryKey(exact)] : undefined;
  const facets = { ...selectedFacets(data, result.selections), ...evidence?.facets };
  return facetsMatch(facets, state.facets) && matchesSearch(prepareSearch(`${configuredText(data, result.selections)} ${evidence?.text ?? ''}`), searchTokens(state.q));
}

export function presetMatchesDiscovery(data: ConfigurationDiscovery, state: DiscoveryState, preset: CompositionPreset): boolean {
  if (Object.entries(state.composition).some(([id, value]) => value && !data.definition.filters?.some((filter) => filter.id === id))) return false;
  if (!presetMatchesFilters(data.definition, state.composition, preset)) return false;
  const evidence = data.evidence[presetDiscoveryKey(preset)];
  const facets = { ...selectedFacets(data, resolveConfiguration(data.definition, preset.selections).selections), ...evidence?.facets };
  return facetsMatch(facets, state.facets) && matchesSearch(prepareSearch(`${configuredText(data, preset.selections)} ${evidence?.text ?? ''}`), searchTokens(state.q));
}

/** Search finite declared choices in memory; never create or persist variant records. */
function visitConfigurations(data: ConfigurationDiscovery, consume: (selections: Selections) => void) {
  const choices = data.definition.tuners.filter((tuner) => tuner.type === 'choice');
  const byId = new Map(choices.map((tuner) => [tuner.id, tuner]));
  const ordered: typeof choices = [];
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    const tuner = byId.get(id);
    if (!tuner) return;
    for (const condition of tuner.when ?? []) visit(condition.tunerId);
    ordered.push(tuner);
  };
  for (const tuner of choices) visit(tuner.id);
  const selected: Selections = Object.fromEntries(data.definition.tuners.map((tuner) => [tuner.id, null]));
  const walk = (index: number) => {
    const tuner = ordered[index];
    if (!tuner) {
      consume(selected);
      return;
    }
    if ((tuner.when ?? []).some((condition) => !condition.values.includes(String(selected[condition.tunerId])))) {
      selected[tuner.id] = null;
      walk(index + 1);
      return;
    }
    for (const option of tuner.options) { selected[tuner.id] = option.id; walk(index + 1); }
    selected[tuner.id] = null;
  };
  walk(0);
}

interface DiscoveryRow {
  selections: Selections;
  facets: DiscoveryFacets;
  text: string;
}

const rowsByDefinition = new WeakMap<ConfigurationDiscovery, DiscoveryRow[]>();

// The same immutable catalogue payload serves every keystroke and filter change.
function configurationRows(data: ConfigurationDiscovery): DiscoveryRow[] {
  const cached = rowsByDefinition.get(data);
  if (cached) return cached;
  const rows: DiscoveryRow[] = [];
  visitConfigurations(data, input => {
    const { permitted, selections, evidence: [preset] } = resolveConfiguration(data.definition, input);
    if (!permitted) return;
    const evidence = preset && data.evidence[presetDiscoveryKey(preset)];
    rows.push({
      selections,
      facets: { ...selectedFacets(data, selections), ...evidence?.facets },
      text: prepareSearch(`${configuredText(data, selections)} ${evidence?.text ?? ''}`),
    });
  });
  rowsByDefinition.set(data, rows);
  return rows;
}

export interface DiscoveryScope {
  facets: DiscoveryFacets;
  composition: Record<string, string[]>;
}

export function configurationDiscoveryScope(data: ConfigurationDiscovery): DiscoveryScope {
  return projectDiscoveryScope(data, emptyDiscovery());
}

/** Each filter offers alternatives compatible with all the other filter groups. */
export function projectDiscoveryScope(data: ConfigurationDiscovery, state: DiscoveryState): DiscoveryScope {
  const facets: DiscoveryFacets = Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, []]));
  const filters = data.definition.filters ?? [];
  const composition: DiscoveryScope['composition'] = Object.fromEntries(filters.map((filter) => [filter.id, []]));
  if (Object.entries(state.composition).some(([id, value]) => value && !filters.some((filter) => filter.id === id))) return { facets, composition };
  const terms = searchTokens(state.q);
  const active = DISCOVERY_GROUPS.filter(key => state.facets[key]?.length);
  const add = (selections: Selections, values: DiscoveryFacets, text: string, preset?: CompositionPreset) => {
    if (!matchesSearch(text, terms)) return;
    const failedFacets = active.filter(key => !state.facets[key]!.some(value => values[key]?.includes(value)));
    const matchesFilter = (id: string, value: string) => preset
      ? presetMatchesFilters(data.definition, { [id]: value }, preset)
      : matchesCompositionFilters(data.definition, { [id]: value }, selections);
    const failedFilters = filters.filter((filter) => state.composition[filter.id] && !matchesFilter(filter.id, state.composition[filter.id]!));
    if (!failedFilters.length) for (const key of DISCOVERY_GROUPS) {
      if (failedFacets.some((failed) => failed !== key)) continue;
      facets[key] = [...new Set([...facets[key]!, ...(values[key] ?? [])])];
    }
    if (!failedFacets.length) for (const filter of filters) {
      if (failedFilters.some((failed) => failed.id !== filter.id)) continue;
      for (const option of filter.options) if (!composition[filter.id]!.includes(option.id) && matchesFilter(filter.id, option.id)) composition[filter.id]!.push(option.id);
    }
  };
  for (const row of configurationRows(data)) add(row.selections, row.facets, row.text);
  for (const preset of data.definition.presets) {
    const selections = resolveConfiguration(data.definition, preset.selections).selections;
    const evidence = data.evidence[presetDiscoveryKey(preset)];
    const text = prepareSearch(`${configuredText(data, selections)} ${evidence?.text ?? ''}`);
    add(selections, { ...selectedFacets(data, selections), ...evidence?.facets }, text, preset);
  }
  return { facets, composition };
}

/** Apply only the part of catalogue discovery that exists in this exercise. */
export function scopedDiscovery(state: DiscoveryState, scope: DiscoveryScope): DiscoveryState {
  return {
    q: state.q,
    facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, state.facets[key]?.filter((value) => scope.facets[key]?.includes(value)) ?? []])),
    composition: Object.fromEntries(Object.entries(state.composition).map(([id, value]) => [id, value && scope.composition[id]?.includes(value) ? value : null])),
  };
}

export const EXERCISE_FILTERS_PARAMETER = 'apply-filters';
export const exerciseFiltersEnabled = (query: URLSearchParams) => query.get(EXERCISE_FILTERS_PARAMETER) !== 'off';
export function writeExerciseFilters(query: URLSearchParams, enabled: boolean) {
  const result = new URLSearchParams(query);
  if (enabled) result.delete(EXERCISE_FILTERS_PARAMETER);
  else result.set(EXERCISE_FILTERS_PARAMETER, 'off');
  return result;
}

/** Search finite declared choices in memory; never create or persist variant records. */
export function projectDiscoveryChoices(data: ConfigurationDiscovery, state: DiscoveryState): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  if (Object.entries(state.composition).some(([id, value]) => value && !data.definition.filters?.some(filter => filter.id === id))) return found;
  const terms = searchTokens(state.q);
  for (const row of configurationRows(data)) {
    if (!matchesSearch(row.text, terms) || !facetsMatch(row.facets, state.facets)
      || !matchesCompositionFilters(data.definition, state.composition, row.selections)) continue;
    for (const [id, value] of Object.entries(row.selections)) if (typeof value === 'string') {
      if (!found.has(id)) found.set(id, new Set());
      found.get(id)!.add(value);
    }
  }
  return found;
}
