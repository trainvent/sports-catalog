import type { LocalizedText, ReviewStatus, SourceRef } from './types.ts';

export const COMPOSITION_CATEGORIES = ['equipment', 'execution', 'range', 'grip', 'resistance', 'load', 'laterality', 'tempo'] as const;
export type CompositionCategory = (typeof COMPOSITION_CATEGORIES)[number];
export type Selection = string | number | null;
export type Selections = Record<string, Selection>;

export interface Condition {
  tunerId: string;
  values: string[];
}

export interface CompositionOption {
  id: string;
  name: LocalizedText;
  equipmentIds?: string[];
  requires?: Condition[];
  explanation?: LocalizedText;
  facets?: Partial<Record<'execution' | 'range' | 'grip' | 'resistance', string[]>>;
}

interface TunerBase {
  id: string;
  category: CompositionCategory;
  name: LocalizedText;
  when?: Condition[];
}

export interface ChoiceTuner extends TunerBase {
  type: 'choice';
  default: string | null;
  toggleDefault?: boolean;
  emptyOption?: string;
  options: CompositionOption[];
}

export interface DurationTuner extends TunerBase {
  type: 'seconds';
  default: null;
}

export interface MassTuner extends TunerBase {
  type: 'kilograms';
  default: null;
}

export type Tuner = ChoiceTuner | DurationTuner | MassTuner;

export interface CompositionFilter {
  id: string;
  name: LocalizedText;
  options: { id: string; name: LocalizedText; matches: Condition[][] }[];
}

export type FilterSelections = Record<string, string | null>;

export interface CompositionPreset {
  variantId: string;
  setupId: string;
  selections: Record<string, string>;
  filterValues?: Record<string, string>;
}

export interface CompositionDefinition {
  id: string;
  reviewStatus: ReviewStatus;
  sources: SourceRef[];
  tuners: Tuner[];
  presets: CompositionPreset[];
  filters?: CompositionFilter[];
}

/** Stable translation targets for nested tuner names and option explanations. */
export function compositionTexts(definition: CompositionDefinition): { id: string; name: LocalizedText; description?: LocalizedText }[] {
  return [...definition.tuners.flatMap((tuner) => [
    { id: `${definition.id}/${tuner.id}`, name: tuner.name },
    ...(tuner.type === 'choice' ? tuner.options.map((option) => ({ id: `${definition.id}/${tuner.id}/${option.id}`, name: option.name, description: option.explanation })) : []),
  ]), ...(definition.filters ?? []).flatMap((filter) => [
    { id: `${definition.id}/${filter.id}`, name: filter.name },
    ...filter.options.map((option) => ({ id: `${definition.id}/${filter.id}/${option.id}`, name: option.name })),
  ])];
}

/** Filters narrow possible arrangements, independently of configuration identity. */
export function matchesCompositionFilters(definition: CompositionDefinition, filters: FilterSelections, selections: Selections): boolean {
  return (definition.filters ?? []).every((filter) => {
    const value = filters[filter.id];
    if (!value) return true;
    return filter.options.find((option) => option.id === value)?.matches.some((scope) => matches(scope, selections)) ?? false;
  });
}

export function presetMatchesFilters(definition: CompositionDefinition, filters: FilterSelections, preset: CompositionPreset): boolean {
  return (definition.filters ?? []).every((filter) => {
    const value = filters[filter.id];
    if (!value) return true;
    const fact = preset.filterValues?.[filter.id];
    if (fact !== undefined) return fact === value;
    return matchesCompositionFilters({ ...definition, filters: [filter] }, filters, preset.selections);
  });
}

/** Project matching scopes onto choices without requiring a named preset. */
export function optionMatchesFilters(definition: CompositionDefinition, filters: FilterSelections, tunerId: string, optionId: string): boolean {
  let scopes: Condition[][] = [[{ tunerId, values: [optionId] }]];
  for (const filter of definition.filters ?? []) {
    const value = filters[filter.id];
    if (!value) continue;
    const option = filter.options.find((option) => option.id === value);
    if (!option) return false;
    scopes = scopes.flatMap((own) => option.matches.map((scope) => [...own, ...scope])).filter((scope) => {
      const domains = new Map<string, Set<string>>();
      for (const condition of scope) {
        const previous = domains.get(condition.tunerId);
        const values = new Set(condition.values.filter((value) => !previous || previous.has(value)));
        if (values.size === 0) return false;
        domains.set(condition.tunerId, values);
      }
      return true;
    });
    if (!scopes.length) return false;
  }
  return true;
}

export const compositionFilterParameter = (filterId: string) => `filter-${filterId}`;

export function readCompositionFilters(definition: CompositionDefinition, query: URLSearchParams): FilterSelections {
  return Object.fromEntries((definition.filters ?? []).map((filter) => {
    const value = query.get(compositionFilterParameter(filter.id));
    return [filter.id, filter.options.some((option) => option.id === value) ? value : null];
  }));
}

export interface ConfigurationProblem {
  tunerId: string;
  kind: 'missing' | 'invalid' | 'incompatible';
  explanation?: LocalizedText;
}

export interface Configuration {
  selections: Selections;
  activeTuners: Tuner[];
  problems: ConfigurationProblem[];
  complete: boolean;
  permitted: boolean;
  evidence: CompositionPreset[];
  key: string;
}

const matches = (conditions: Condition[] | undefined, selections: Selections) =>
  (conditions ?? []).every((condition) => typeof selections[condition.tunerId] === 'string' && condition.values.includes(selections[condition.tunerId] as string));

export function defaultSelections(definition: CompositionDefinition): Selections {
  return Object.fromEntries(definition.tuners.map((tuner) => [tuner.id, tuner.default]));
}

/** Missing preset fields stay unclassified; they never inherit the page defaults. */
export function presetSelections(definition: CompositionDefinition, preset: CompositionPreset): Selections {
  return Object.fromEntries(definition.tuners.map((tuner) => [tuner.id, preset.selections[tuner.id] ?? null]));
}

export function optionAvailable(option: CompositionOption, selections: Selections): boolean {
  return matches(option.requires, selections);
}

function pendingAccessorySelections(definition: CompositionDefinition, input: Selections, activeTuners: Tuner[]): Selections {
  const active = new Set(activeTuners.map(tuner => tuner.id));
  return Object.fromEntries(definition.tuners.filter(tuner => tuner.type === 'choice'
    && (tuner.emptyOption !== undefined || tuner.toggleDefault)
    && !active.has(tuner.id) && input[tuner.id] != null
    && input[tuner.id] !== tuner.emptyOption && input[tuner.id] !== tuner.default
  ).map(tuner => [tuner.id, input[tuner.id]!]));
}

export function configurationQuery(definition: CompositionDefinition, selections: Selections): string {
  const query = new URLSearchParams();
  const resolved = resolveActiveSelections(definition, selections);
  const shared = { ...resolved.selections, ...pendingAccessorySelections(definition, selections, resolved.activeTuners) };
  for (const id of Object.keys(shared).sort()) {
    const value = shared[id];
    if (value !== null && value !== undefined) query.set(id, String(value));
  }
  return query.toString();
}

// Older Muscle-up links and workbook selections combined grip and orientation.
function expandMuscleUpGrip(definition: CompositionDefinition, input: Selections, hasDirection = 'hand-direction' in input): Selections {
  if (definition.id !== 'muscle-up' || hasDirection
    || !definition.tuners.some(tuner => tuner.id === 'hand-direction')) return input;
  if (input.grip === 'overhand') return { ...input, grip: 'regular', 'hand-direction': 'overhand' };
  if (input.grip === 'false-grip') return { ...input, 'hand-direction': 'neutral' };
  return input;
}

// Older links and workbook keys predate the optional L-sit and ring turn.
function isStandardPosition(id: string) {
  return id === 'leg-position' || id === 'ring-turn';
}

export function readSelections(definition: CompositionDefinition, query: URLSearchParams): Selections {
  const supplied = definition.tuners.some((tuner) => query.has(tuner.id));
  if (!supplied) return defaultSelections(definition);
  const selections = Object.fromEntries(definition.tuners.map((tuner) => {
    const raw = query.get(tuner.id);
    if (raw === null && isStandardPosition(tuner.id)) return [tuner.id, tuner.default];
    if (raw === null || raw.trim() === '') return [tuner.id, null];
    return [tuner.id, tuner.type !== 'choice' ? Number(raw) : raw];
  }));
  return expandMuscleUpGrip(definition, selections, query.has('hand-direction'));
}

function resolveActiveSelections(definition: CompositionDefinition, supplied: Selections) {
  const input = expandMuscleUpGrip(definition, supplied);
  const selections: Selections = {};
  const tunersById = new Map(definition.tuners.map((tuner) => [tuner.id, tuner]));
  const active = new Map<string, boolean>();
  const visiting = new Set<string>();
  const isActive = (tuner: Tuner): boolean => {
    if (active.has(tuner.id)) return active.get(tuner.id)!;
    if (visiting.has(tuner.id)) return false;
    visiting.add(tuner.id);
    const enabled = (tuner.when ?? []).every((condition) => {
      const dependency = tunersById.get(condition.tunerId);
      const value = input[condition.tunerId];
      return dependency !== undefined && isActive(dependency) && typeof value === 'string' && condition.values.includes(value);
    });
    visiting.delete(tuner.id);
    active.set(tuner.id, enabled);
    return enabled;
  };
  const activeTuners = definition.tuners.filter(isActive);
  for (const tuner of activeTuners) {
    selections[tuner.id] = input[tuner.id] === undefined && isStandardPosition(tuner.id) ? tuner.default : input[tuner.id] ?? null;
  }
  return { selections, activeTuners };
}

/** Configuration permission and exact evidence are separate; unknown facts are never borrowed. */
export function resolveConfiguration(definition: CompositionDefinition, input: Selections): Configuration {
  const { selections, activeTuners } = resolveActiveSelections(definition, input);
  const problems: ConfigurationProblem[] = Object.keys(pendingAccessorySelections(definition, input, activeTuners))
    .map(tunerId => ({ tunerId, kind: 'incompatible' }));
  for (const tuner of activeTuners) {
    const value = selections[tuner.id];
    if (tuner.type !== 'choice') {
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)) problems.push({ tunerId: tuner.id, kind: 'invalid' });
      continue;
    }
    if (value === null) {
      problems.push({ tunerId: tuner.id, kind: 'missing' });
      continue;
    }
    const option = tuner.options.find((option) => option.id === value);
    if (!option) problems.push({ tunerId: tuner.id, kind: 'invalid' });
    else if ((option.requires ?? []).some((condition) => {
      const dependency = selections[condition.tunerId];
      return dependency !== null && (typeof dependency !== 'string' || !condition.values.includes(dependency));
    })) problems.push({ tunerId: tuner.id, kind: 'incompatible', explanation: option.explanation });
  }
  const complete = !problems.some((problem) => problem.kind === 'missing');
  const permitted = problems.length === 0;
  const hasTempo = activeTuners.some((tuner) => tuner.type === 'seconds' && selections[tuner.id] !== null);
  const evidence = !permitted || hasTempo ? [] : definition.presets.filter((preset) => activeTuners.every((tuner) =>
    tuner.type !== 'choice' || preset.selections[tuner.id] === selections[tuner.id],
  ));
  const query = new URLSearchParams();
  const masses = new Set(activeTuners.filter(tuner => tuner.type === 'kilograms').map(tuner => tuner.id));
  for (const id of Object.keys(selections).sort()) {
    if (isStandardPosition(id) && selections[id] === 'standard') continue;
    if (selections[id] !== null && !masses.has(id)) query.set(id, String(selections[id]));
  }
  return { selections, activeTuners, problems, complete, permitted, evidence, key: `${definition.id}?${query}` };
}
