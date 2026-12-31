import { COMMON_FILTER_OPTIONS, LONG_FILTER } from '../../../lib/config.ts';
import type { IndexEntry } from '../../../lib/export/build.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import { localized, t, type Key, type Locale } from './i18n.ts';
import type { CompositionFilter } from '../../../lib/model/composition.ts';
import type { SiteData } from './catalog.ts';
import { movementLabels, movementProfile, patternHeader } from '../../../lib/model/movement.ts';
import { equipmentLabel, gripFacetLabel, levelLabel, regionOf, resistanceLabel, termLabel } from './format.ts';

export interface FilterGroup {
  key: string;
  label: string;
  open: boolean;
  options: { value: string; label: string }[];
  /** For long groups: the most used options, shown before the full list is opened. */
  common?: Set<string>;
}

type FacetKey = keyof IndexEntry['facets'];
const LAST = new Set(['unknown', 'inapplicable', 'none']);
const LEVEL_ORDER = ['beginner', 'intermediate', 'expert', 'unknown'];
const filterCache = new WeakMap<SiteData, Map<Locale, FilterGroup[]>>();

function values(index: IndexEntry[], facet: FacetKey): string[] {
  return [...new Set(index.flatMap((e) => e.facets[facet] as string[]))];
}

function byLabel(options: { value: string; label: string }[], locale: Locale) {
  return options.sort((a, b) => Number(LAST.has(a.value)) - Number(LAST.has(b.value)) || a.label.localeCompare(b.label, locale));
}

function ordered(list: string[], order: string[]) {
  return list.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

function mostUsed(index: IndexEntry[], facet: FacetKey, options: { value: string }[]): Set<string> {
  const uses = (value: string) => index.filter((e) => (e.facets[facet] as string[]).includes(value)).length;
  const ranked = options.filter((o) => o.value !== 'unknown' && o.value !== 'inapplicable').map((o) => ({ value: o.value, uses: uses(o.value) }));
  return new Set(ranked.sort((a, b) => b.uses - a.uses).slice(0, COMMON_FILTER_OPTIONS).map((o) => o.value));
}

export function filterGroups(locale: Locale, data: SiteData): FilterGroup[] {
  const cached = filterCache.get(data)?.get(locale);
  if (cached) return cached;
  const { index } = data;
  const compositionLabel = (facet: 'execution' | 'range' | 'grip' | 'resistance', value: string) => {
    for (const definition of data.catalog.compositions) for (const tuner of definition.tuners) if (tuner.type === 'choice') {
      const option = tuner.options.find((option) => option.facets?.[facet]?.includes(value));
      if (option) return localized(locale, option.name)!.text;
    }
    return value;
  };
  const group = (key: string, labelKey: Key, options: { value: string; label: string }[], open = false, facet?: FacetKey): FilterGroup => ({
    key,
    label: t(locale, labelKey),
    open,
    options,
    common: facet && options.length > LONG_FILTER ? mostUsed(index, facet, options) : undefined,
  });
  const result: FilterGroup[] = [
    group('equipment', 'filter.equipment', byLabel(values(index, 'equipment').map((v) => ({ value: v, label: equipmentLabel(locale, data, v) })), locale), true, 'equipment'),
    {
      key: 'pattern',
      label: patternHeader[locale],
      open: true,
      options: byLabel(Object.entries(movementLabels).map(([value, name]) => ({ value, label: name[locale] })), locale),
    },
    group('level', 'filter.level', ordered(values(index, 'levels'), LEVEL_ORDER).map((v) => ({ value: v, label: levelLabel(locale, v as never) }))),
    group('execution', 'filter.execution', byLabel(values(index, 'executions').map((v) => ({ value: v, label: data.terms.has(v) || LAST.has(v) ? termLabel(locale, data, v) : compositionLabel('execution', v) })), locale)),
    group('range', 'filter.range', byLabel(values(index, 'ranges').map((v) => ({ value: v, label: data.terms.has(v) || LAST.has(v) ? termLabel(locale, data, v) : compositionLabel('range', v) })), locale), false, 'ranges'),
    group('grip', 'filter.grip', byLabel(values(index, 'grips').map((v) => ({ value: v, label: ['underhand', 'neutral', 'overhand', 'described', 'unknown', 'inapplicable'].includes(v) ? gripFacetLabel(locale, v) : compositionLabel('grip', v) })), locale)),
    group('resistance', 'filter.resistance', byLabel(values(index, 'resistance').map((v) => ({ value: v, label: resistanceLabel(locale, data, v) })), locale)),
    group('review', 'filter.review', [
      { value: 'reviewed', label: t(locale, 'review.reviewed') },
      { value: 'unreviewed', label: t(locale, 'review.unreviewed') },
    ]),
  ];
  if (!filterCache.has(data)) filterCache.set(data, new Map());
  filterCache.get(data)!.set(locale, result);
  return result;
}

export function compositionFilterGroups(data: SiteData): CompositionFilter[] {
  const filters = new Map<string, CompositionFilter>();
  for (const definition of data.catalog.compositions) for (const filter of definition.filters ?? []) {
    const previous = filters.get(filter.id);
    if (!previous) filters.set(filter.id, { ...filter, options: [...filter.options] });
    else for (const option of filter.options) if (!previous.options.some((known) => known.id === option.id)) previous.options.push(option);
  }
  return [...filters.values()];
}

function regions(data: SiteData, muscles: string[]): string[] {
  return [...new Set(muscles.map((m) => regionOf(data, m)).filter((r): r is string => r !== null))];
}

/** Space-separated facet values per card, read by the browse script. */
export function cardAttributes(data: SiteData, entry: IndexEntry): Record<string, string> {
  const f = entry.facets;
  const primary = regions(data, f.primaryMuscles);
  return {
    ...Object.fromEntries((data.catalog.compositions.find((definition) => definition.id === entry.id)?.filters ?? []).map((filter) => [`data-config-${filter.id}`, filter.options.map((option) => option.id).join(' ')])),
    'data-equipment': f.equipment.join(' '),
    'data-pattern': movementProfile(entry.id)?.primary ?? '',
    'data-level': f.levels.join(' '),
    'data-execution': f.executions.join(' '),
    'data-range': f.ranges.join(' '),
    'data-grip': f.grips.join(' '),
    'data-resistance': f.resistance.join(' '),
    'data-review': entry.reviewStatus,
    'data-primary': primary.join(' '),
    'data-secondary': regions(data, f.secondaryMuscles).filter((r) => !primary.includes(r)).join(' '),
  };
}

/** Exercise, alias, variant and equipment names in every language, matched from word starts by the browse script. */
const mergedNames = new WeakMap<SiteData, Map<string, LocalizedText[]>>();

/** Names of retired records by the exercise that replaced them, so their old names still find it. */
function retiredNamesByReplacement(data: SiteData): Map<string, LocalizedText[]> {
  let names = mergedNames.get(data);
  if (!names) {
    names = new Map();
    for (const old of data.index) {
      for (const id of old.status === 'deprecated' ? (old.replacedBy ?? []) : []) names.set(id, [...(names.get(id) ?? []), old.name]);
    }
    mergedNames.set(data, names);
  }
  return names;
}

export function searchText(data: SiteData, entry: IndexEntry): string {
  const variants = entry.variantIds.map((id) => data.variants.get(id)!).filter((v) => v.status === 'active');
  const equipment = entry.facets.equipment.map((id) => data.equipment.get(id)?.name).filter((n) => n !== undefined);
  const retired = retiredNamesByReplacement(data).get(entry.id) ?? [];
  const names = [entry.name, ...variants.map((v) => v.name), ...equipment, ...retired].flatMap((n) => Object.values(n));
  return [...new Set([...names, ...Object.values(entry.aliases ?? {}).flat()])].join(' ').toLowerCase();
}

/** Checked exercises first, then merged families awaiting review, then raw imports. */
export function listRank(entry: Pick<IndexEntry, 'reviewStatus' | 'familyStatus'>): number {
  if (entry.reviewStatus === 'reviewed') return 0;
  return entry.familyStatus === 'resolved' ? 1 : 2;
}
