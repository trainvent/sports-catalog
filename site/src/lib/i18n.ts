import { DEFAULT_LOCALE, LOCALES, SITE_ORIGIN, type Locale } from '../../../lib/config.ts';
import type { LocalizedList, LocalizedText } from '../../../lib/model/types.ts';
import de from '../i18n/de.json' with { type: 'json' };
import en from '../i18n/en.json' with { type: 'json' };

export type Key = keyof typeof en;
const dictionaries: Record<Locale, Record<Key, string>> = { en, de };

export function t(locale: Locale, key: Key, values: Record<string, string | number> = {}): string {
  const template = dictionaries[locale][key];
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
}

export function isLocale(value: string | undefined): value is Locale {
  return (LOCALES as readonly string[]).includes(value ?? '');
}

export function localePaths() {
  return LOCALES.map((lang) => ({ params: { lang } }));
}

/** Text in the requested locale, or the original with an explicit missing-translation flag. */
export interface Localized {
  text: string;
  lang: Locale;
  missing: boolean;
}

export function localized(locale: Locale, value: LocalizedText | undefined): Localized | undefined {
  if (!value) return undefined;
  const own = value[locale];
  if (own) return { text: own, lang: locale, missing: false };
  return { text: value.en, lang: 'en', missing: locale !== 'en' };
}

export function localizedList(locale: Locale, value: LocalizedList | undefined): { items: string[]; lang: Locale; missing: boolean } | undefined {
  if (!value) return undefined;
  const own = value[locale];
  if (own) return { items: own, lang: locale, missing: false };
  return { items: value.en, lang: 'en', missing: locale !== 'en' };
}

export function path(locale: Locale, ...segments: string[]): string {
  const rest = segments.filter(Boolean).join('/');
  return `/${locale}/${rest ? `${rest}/` : ''}`;
}

export function otherLocalePath(current: string, target: Locale): string {
  return current.replace(/^\/(en|de)\//, `/${target}/`);
}

export function absolute(pathname: string): string {
  return `${SITE_ORIGIN}${pathname}`;
}

export { DEFAULT_LOCALE, LOCALES, type Locale };
