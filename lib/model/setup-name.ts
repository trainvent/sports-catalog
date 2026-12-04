import { LOCALES } from '../config.ts';
import type { Equipment, LocalizedText, Setup, Term } from './types.ts';

export const NO_EQUIPMENT_LABEL = 'no-equipment';
export const UNSPECIFIED_EQUIPMENT_LABEL = 'equipment-not-specified';

/**
 * A setup's name is its equipment list ("Barbell, Squat rack"; "2 × Kettlebell").
 * A locale appears only when every part has text in it, so German is never half-translated.
 */
export function setupName(setup: Setup, equipment: Map<string, Equipment>, labels: Map<string, Term>): LocalizedText {
  if (setup.equipment === 'unknown') return labels.get(UNSPECIFIED_EQUIPMENT_LABEL)!.name;
  if (setup.equipment.length === 0) return labels.get(NO_EQUIPMENT_LABEL)!.name;
  const counts = new Map<string, number>();
  for (const id of setup.equipment) counts.set(id, (counts.get(id) ?? 0) + 1);
  const name: LocalizedText = { en: '' };
  for (const locale of LOCALES) {
    const parts: string[] = [];
    for (const [id, count] of counts) {
      const text = equipment.get(id)?.name[locale];
      if (!text) break;
      // English common nouns continue in lower case ("Barbell, squat rack"); names like "EZ curl bar" keep theirs.
      const part = locale === 'en' && parts.length > 0 && /^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text;
      parts.push(count > 1 ? `${count} × ${part}` : part);
    }
    if (parts.length === counts.size) name[locale] = parts.join(', ');
  }
  return name;
}
