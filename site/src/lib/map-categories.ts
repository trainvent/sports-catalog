import sourceExercises from '../../../data/sources/free-exercise-db/exercises.json' with { type: 'json' };
import { SISSY_SQUAT } from './squat-family.ts';
import type { SiteData } from './catalog.ts';
import type { Locale } from './i18n.ts';

const sports = ['calisthenics', 'streetlifting', 'yoga'] as const;
const training = [
  { id: 'gym', source: 'strength', en: 'Gym', de: 'Gym' },
  { id: 'powerlifting', source: 'powerlifting', en: 'Powerlifting', de: 'Powerlifting' },
  { id: 'weightlifting', source: 'olympic weightlifting', en: 'Olympic weightlifting', de: 'Olympisches Gewichtheben' },
  { id: 'strongman', source: 'strongman', en: 'Strongman', de: 'Strongman' },
  { id: 'cardio', source: 'cardio', en: 'Cardio', de: 'Cardio' },
  { id: 'plyometrics', source: 'plyometrics', en: 'Plyometrics', de: 'Plyometrie' },
  { id: 'stretching', source: 'stretching', en: 'Stretching', de: 'Stretching' },
] as const;

export type MapCategory = (typeof sports)[number] | (typeof training)[number]['id'];
export interface MapCategoryLabel { id: MapCategory; label: string }

const sourceCategory = new Map(sourceExercises.map(({ id, category }) => [id, category]));

export function mapCategories(data: SiteData, locale: Locale) {
  const categories: MapCategoryLabel[] = [
    ...sports.map(id => ({ id, label: data.terms.get(id)!.name.en })),
    ...training.map(group => ({ id: group.id, label: group[locale] })),
  ];
  const byExercise = new Map<string, Set<MapCategory>>([
    [SISSY_SQUAT, new Set(['gym'])],
    ['wrist-shoulder-stretch-routine', new Set(['stretching'])],
  ]);
  for (const { sourceId, targets } of data.catalog.provenance.importMappings) {
    const group = training.find(item => item.source === sourceCategory.get(sourceId));
    if (!group) continue;
    // Retired imports can still point to active variants under a different exercise.
    for (const target of targets) {
      const record = target.kind === 'exercise' ? data.exercises.get(target.id) : data.variants.get(target.id);
      if (record?.status !== 'active') continue;
      const id = 'exerciseId' in record ? record.exerciseId : record.id;
      const groups = byExercise.get(id) ?? new Set<MapCategory>();
      groups.add(group.id);
      byExercise.set(id, groups);
    }
  }
  function membership(id: string, tags?: string[]) {
    const groups = byExercise.get(id);
    return categories.map(c => c.id).filter(category => tags?.includes(category) || groups?.has(category));
  }
  return { categories, membership };
}
