import { describe, expect, it } from 'vitest';
import { movementLabels, patternHeader } from '../lib/model/movement.ts';
import de from '../site/src/i18n/de.json' with { type: 'json' };
import en from '../site/src/i18n/en.json' with { type: 'json' };
import { cardAttributes, filterGroups } from '../site/src/lib/browse.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { resistanceLabel } from '../site/src/lib/format.ts';
import { localized, otherLocalePath, t } from '../site/src/lib/i18n.ts';

const data = await siteData();

describe('interface text', () => {
  it('has the same keys and placeholders in both languages', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) expect(placeholders(de[key]), key).toEqual(placeholders(en[key]));
  });

  it('falls back to English with an explicit missing flag', () => {
    expect(localized('de', { en: 'Dip' })).toEqual({ text: 'Dip', lang: 'en', missing: true });
    expect(localized('de', { en: 'Pull-up', de: 'Klimmzug' })).toEqual({ text: 'Klimmzug', lang: 'de', missing: false });
    expect(t('en', 'browse.count', { count: 3 })).toBe('3 exercises');
    expect(otherLocalePath('/en/exercises/dip/', 'de')).toBe('/de/exercises/dip/');
  });
});

describe('browse', () => {
  it('offers the same movement patterns as the exercise details in each language', () => {
    for (const locale of ['de', 'en'] as const) {
      const group = filterGroups(locale, data).find(g => g.key === 'pattern')!;
      expect(group.label).toBe(patternHeader[locale]);
      expect(group.options).toHaveLength(Object.keys(movementLabels).length);
      for (const [value, name] of Object.entries(movementLabels)) {
        expect(group.options).toContainEqual({ value, label: name[locale] });
      }
    }
  });

  it('offers every filter group with labelled options', () => {
    const groups = filterGroups('en', data);
    expect(groups.map((g) => g.key)).toEqual(['equipment', 'pattern', 'level', 'execution', 'range', 'grip', 'resistance', 'review']);
    for (const group of groups) {
      expect(group.options.length, group.key).toBeGreaterThan(0);
      for (const option of group.options) expect(option.label, `${group.key}:${option.value}`).not.toBe('');
    }
  });

  it('uses the primary pattern for a mixed movement and maps muscles to regions', () => {
    const attributes = cardAttributes(data, data.index.find((e) => e.id === 'muscle-up')!);
    expect(attributes['data-pattern']).toBe('pull');
    expect(attributes['data-primary']).toBe('lats');
    expect(attributes['data-secondary']!.split(' ')).not.toContain('lats');
  });

  it('labels unspecified assistance without inventing a device', () => {
    expect(resistanceLabel('en', data, data.setups.get('support-assisted')!.resistance)).toBe('Pole, assisting');
  });
});

describe('related exercises', () => {
  it('derives groups from shared tags or primary muscles, never the exercise itself', () => {
    const related = data.related('muscle-up');
    expect(related.length).toBeGreaterThan(0);
    expect(related.map((r) => r.exercise.id)).not.toContain('muscle-up');
    for (const r of related) expect(r.tags.length + r.muscles.length).toBeGreaterThan(0);
  });
});
