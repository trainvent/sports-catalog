import { indexEntry, type IndexEntry } from '../../../lib/export/build.ts';
import { resolveTunerNames } from '../../../lib/model/tuner-dictionary.ts';
import { loadCatalog } from '../../../lib/model/load.ts';
import { resolveAssumptions, type ResolvedAssumption } from '../../../lib/model/resolve.ts';
import type { Catalog, Composite, Equipment, Exercise, Setup, Term, Variant } from '../../../lib/model/types.ts';

export interface Related {
  exercise: Exercise;
  tags: string[];
  muscles: string[];
}

export interface SiteData {
  catalog: Catalog;
  exercises: Map<string, Exercise>;
  variants: Map<string, Variant>;
  setups: Map<string, Setup>;
  equipment: Map<string, Equipment>;
  composites: Map<string, Composite>;
  variantsByExercise: Map<string, Variant[]>;
  variantsBySetup: Map<string, Variant[]>;
  setupsByEquipment: Map<string, Setup[]>;
  index: IndexEntry[];
  assumptions: Map<string, ResolvedAssumption>;
  terms: Map<string, Term>;
  related(exerciseId: string): Related[];
}

let loaded: Promise<SiteData> | undefined;

export function siteData(): Promise<SiteData> {
  loaded ??= build();
  return loaded;
}

const RELATED_LIMIT = 6;

function group<T>(items: [string, T][]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const [key, value] of items) map.set(key, [...(map.get(key) ?? []), value]);
  return map;
}

async function build(): Promise<SiteData> {
  const catalog = await loadCatalog();
  catalog.compositions = resolveTunerNames(catalog).compositions;
  const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
  const exercises = byId(catalog.exercises);
  const variants = byId(catalog.variants);
  const setups = byId(catalog.setups);
  const equipment = byId(catalog.equipment);
  const composites = byId(catalog.composites);
  const variantsByExercise = group(catalog.variants.map((v) => [v.exerciseId, v]));
  const variantsBySetup = group(catalog.variants.flatMap((v) => v.setups.map((p) => [p.setupId, v] as [string, Variant])));
  const setupsByEquipment = group(catalog.setups.flatMap((s) => (Array.isArray(s.equipment) ? s.equipment.map((e) => [e, s] as [string, Setup]) : [])));
  const compositions = new Map(catalog.compositions.map((definition) => [definition.id, definition]));
  const index = catalog.exercises.map((e) => indexEntry(e, variantsByExercise.get(e.id) ?? [], setups, compositions.get(e.id)));
  const assumptions = new Map(resolveAssumptions(catalog).map((a) => [`${a.variantId}|${a.setupId}`, a]));
  const v = catalog.vocabulary;
  const terms = new Map<string, Term>([...v.executions, ...v.ranges, ...v.tags, ...v.muscles, ...v.regions].map((term) => [term.id, term]));
  const facets = new Map(index.map((entry) => [entry.id, entry.facets]));

  const known = (values: string[]) => values.filter((v) => v !== 'unknown' && v !== 'none');
  const overlap = (own: Set<string>, other: string[]) => other.filter((v) => own.has(v)).length;

  /** Candidates share explicit tags or primary muscles; similar names, equipment and secondary muscles rank first. Never a progression. */
  function related(exerciseId: string): Related[] {
    const own = facets.get(exerciseId)!;
    const ownTags = new Set(own.tags);
    const ownMuscles = new Set(own.primaryMuscles.filter((m) => m !== 'unknown'));
    const ownWords = new Set(nameWords(exercises.get(exerciseId)!.name.en));
    const ownEquipment = new Set(known(own.equipment));
    const ownSecondary = new Set(known(own.secondaryMuscles));
    const scored: (Related & { score: number })[] = [];
    for (const entry of index) {
      if (entry.id === exerciseId || entry.status !== 'active') continue;
      const tags = entry.facets.tags.filter((tag) => ownTags.has(tag));
      const primary = entry.facets.primaryMuscles.filter((m) => m !== 'unknown');
      const sameMuscles = ownMuscles.size > 0 && primary.length === ownMuscles.size && primary.every((m) => ownMuscles.has(m));
      if (!tags.length && !sameMuscles) continue;
      const exercise = exercises.get(entry.id)!;
      const score =
        tags.length * 2 +
        (sameMuscles ? 3 : 0) +
        (exercise.reviewStatus === 'reviewed' ? 1 : 0) +
        overlap(ownWords, nameWords(exercise.name.en)) * 3 +
        overlap(ownEquipment, known(entry.facets.equipment)) * 2 +
        overlap(ownSecondary, known(entry.facets.secondaryMuscles));
      scored.push({ exercise, tags, muscles: sameMuscles ? primary : [], score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.exercise.name.en.localeCompare(b.exercise.name.en))
      .slice(0, RELATED_LIMIT);
  }

  return { catalog, exercises, variants, setups, equipment, composites, variantsByExercise, variantsBySetup, setupsByEquipment, index, assumptions, terms, related };
}

const STOP_WORDS = new Set(['with', 'the', 'and', 'on', 'to', 'a', 'of', 'in', 'one', 'arm', 'leg', 'alternating', 'single']);

/** Lower-case word stems of an English name, for ranking related exercises. */
function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/-/g, '')
    .split(/[^a-z0-9]+/)
    .map((w) => w.replace(/s$/, ''))
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}
