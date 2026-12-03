import { gripFacet, resistanceFacet } from '../../../lib/export/build.ts';
import type { Grip, Level, Resistance, Term } from '../../../lib/model/types.ts';
import { localized, t, type Key, type Locale } from './i18n.ts';
import type { SiteData } from './catalog.ts';

/** Label for a classified field: a vocabulary term, or an explicit unknown / not applicable. */
export function termLabel(locale: Locale, data: SiteData, value: string): string {
  if (value === 'unknown') return t(locale, 'unknown');
  if (value === 'inapplicable') return t(locale, 'inapplicable');
  const term: Term | undefined = data.terms.get(value);
  return term ? localized(locale, term.name)!.text : value;
}

export function levelLabel(locale: Locale, level: Level): string {
  return t(locale, level === 'unknown' ? 'level.unknown' : (`level.${level}` as Key));
}

export function gripLabel(locale: Locale, grip: Grip): string {
  const facet = gripFacet(grip);
  if (facet === 'unknown' || facet === 'inapplicable') return t(locale, facet);
  const description = typeof grip === 'object' ? localized(locale, grip.description)?.text : undefined;
  if (facet === 'described') return description ?? t(locale, 'grip.described');
  const name = t(locale, `grip.${facet}` as Key);
  return description ? `${name} – ${description}` : name;
}

export function gripFacetLabel(locale: Locale, facet: string): string {
  return facet === 'unknown' || facet === 'inapplicable' ? t(locale, facet) : t(locale, `grip.${facet}` as Key);
}

export function equipmentLabel(locale: Locale, data: SiteData, id: string): string {
  if (id === 'none') return t(locale, 'setup.noEquipment');
  if (id === 'unknown') return t(locale, 'unknown');
  return localized(locale, data.equipment.get(id)?.name)?.text ?? id;
}

export function resistanceLabel(locale: Locale, data: SiteData, resistance: Resistance | string): string {
  const facet = typeof resistance === 'string' ? resistance : resistanceFacet(resistance);
  if (facet === 'unknown' || facet === 'inapplicable') return t(locale, facet);
  if (facet === 'none') return t(locale, 'effect.none');
  const [device, effect] = facet.split(':') as [string, string];
  const name = device === 'unknown' ? t(locale, 'device.unknown') : equipmentLabel(locale, data, device);
  return `${name}, ${t(locale, `effect.${effect}` as Key)}`;
}

export function forceLabel(locale: Locale, value: string): string {
  return t(locale, value === 'unknown' ? 'force.unknown' : (`force.${value}` as Key));
}

export function regionOf(data: SiteData, muscle: string): string | null {
  return data.catalog.vocabulary.muscles.find((m) => m.id === muscle)?.region ?? null;
}

export function regionNames(locale: Locale, data: SiteData): Map<string, string> {
  return new Map(data.catalog.vocabulary.regions.map((r) => [r.id, localized(locale, r.name)!.text]));
}

export function muscleNames(locale: Locale, data: SiteData, muscles: string[] | 'unknown'): string {
  if (muscles === 'unknown') return t(locale, 'unknown');
  if (muscles.length === 0) return t(locale, 'none');
  return muscles.map((m) => termLabel(locale, data, m)).join(', ');
}

/** Region display states; primary wins when a region holds both. */
export function regionStates(data: SiteData, primary: string[] | 'unknown', secondary: string[] | 'unknown'): Map<string, 'primary' | 'secondary'> {
  const states = new Map<string, 'primary' | 'secondary'>();
  for (const m of secondary === 'unknown' ? [] : secondary) {
    const region = regionOf(data, m);
    if (region) states.set(region, 'secondary');
  }
  for (const m of primary === 'unknown' ? [] : primary) {
    const region = regionOf(data, m);
    if (region) states.set(region, 'primary');
  }
  return states;
}

export function sortByName<T extends { name: { en: string } & Partial<Record<Locale, string>> }>(locale: Locale, items: T[]): T[] {
  return items.slice().sort((a, b) => (a.name[locale] ?? a.name.en).localeCompare(b.name[locale] ?? b.name.en, locale));
}
