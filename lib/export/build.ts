import { movementProfile } from "../model/movement.ts";
import { API_BASE, API_VERSION, SCHEMA_VERSION } from '../config.ts';
import { resolveTunerNames } from '../model/tuner-dictionary.ts';
import { sha256 } from '../model/load.ts';
import { forceFrom, resolveAssumptions, resolveInstructions, resolveMetadata } from '../model/resolve.ts';
import type { Catalog, Exercise, Grip, Resistance, Setup, Variant } from '../model/types.ts';
import type { CompositionDefinition } from '../model/composition.ts';

export const UNKNOWN = 'unknown';

export function serialize(value: unknown): string {
  return `${JSON.stringify(value)}\n`;
}

export function sourcesBlock(catalog: Catalog) {
  const u = catalog.provenance.freeExerciseDb;
  return [
    {
      id: u.id,
      name: u.name,
      homepage: u.homepage,
      revision: u.revision,
      sourceUrl: u.sourceUrl,
      sha256: u.sha256,
      entries: u.entries,
      license: u.license,
      licenseUrl: u.licenseUrl,
      recordUrlTemplate: u.recordUrlTemplate,
      imagesImported: false,
    },
    { id: catalog.provenance.sports.id, name: catalog.provenance.sports.name, revision: catalog.provenance.sports.revision, public: false },
    ...catalog.provenance.references.map((source) => ({ ...source, homepage: source.url, sourceUrl: source.url, public: true })),
  ];
}

const LICENSING = {
  catalogue: 'MIT',
  note: 'Original records and code use the MIT License. Records imported from free-exercise-db retain its Unlicense and source attribution. No upstream exercise photographs are included.',
};

export function exportVariant(exercise: Exercise, variant: Variant) {
  const meta = resolveMetadata(exercise, variant);
  return {
    ...variant,
    resolved: {
      balance: meta.balance,
      force: meta.force,
      level: meta.level,
      primaryMuscles: meta.primaryMuscles,
      secondaryMuscles: meta.secondaryMuscles,
      instructions: resolveInstructions(exercise, variant),
    },
    setups: variant.setups.map((pair) => {
      const m = resolveMetadata(exercise, variant, pair);
      return {
        ...pair,
        resolved: { balance: m.balance, force: m.force, level: m.level, primaryMuscles: m.primaryMuscles, secondaryMuscles: m.secondaryMuscles },
      };
    }),
  };
}

export function exportExercise(exercise: Exercise) {
  return { ...exercise, movement: movementProfile(exercise.id), force: forceFrom(exercise.balance, exercise.static) };
}

export function gripFacet(grip: Grip): string {
  if (typeof grip === 'string') return grip;
  if (grip.orientation === 0) return 'underhand';
  if (grip.orientation === 0.5) return 'neutral';
  if (grip.orientation === 1) return 'overhand';
  return 'described';
}

export function resistanceFacet(resistance: Resistance): string {
  if (typeof resistance === 'string') return resistance;
  if (!resistance.device) return 'none';
  return `${resistance.device}:${resistance.effect}`;
}

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

export function indexEntry(exercise: Exercise, variants: Variant[], setups: Map<string, Setup>, composition?: CompositionDefinition) {
  const active = variants.filter((v) => v.status === 'active');
  const facet = {
    equipment: new Set<string>(),
    executions: new Set<string>(),
    ranges: new Set<string>(),
    grips: new Set<string>(),
    resistance: new Set<string>(),
    force: new Set<string>(),
    levels: new Set<string>(),
    units: new Set<string>(),
    primaryMuscles: new Set<string>(),
    secondaryMuscles: new Set<string>(),
    tags: new Set<string>(exercise.tags ?? []),
  };
  for (const variant of active) {
    facet.executions.add(variant.execution);
    facet.ranges.add(variant.range);
    facet.grips.add(gripFacet(variant.grip));
    facet.units.add(variant.unit);
    for (const tag of variant.tags ?? []) facet.tags.add(tag);
    for (const pair of variant.setups) {
      const setup = setups.get(pair.setupId)!;
      if (setup.equipment === UNKNOWN) facet.equipment.add(UNKNOWN);
      else if (setup.equipment.length === 0) facet.equipment.add('none');
      else for (const id of setup.equipment) facet.equipment.add(id);
      facet.resistance.add(resistanceFacet(setup.resistance));
      const meta = resolveMetadata(exercise, variant, pair);
      facet.levels.add(meta.level.value);
      for (const f of meta.force.filters) facet.force.add(f);
      if (meta.force.dynamic === null && meta.force.static !== true) facet.force.add(UNKNOWN);
      for (const [key, list] of [
        ['primaryMuscles', meta.primaryMuscles.value],
        ['secondaryMuscles', meta.secondaryMuscles.value],
      ] as const) {
        if (list === UNKNOWN) facet[key].add(UNKNOWN);
        else for (const m of list) facet[key].add(m);
      }
    }
  }
  for (const tuner of composition?.tuners ?? []) {
    if (tuner.type !== 'choice') continue;
    for (const option of tuner.options) {
      for (const id of option.equipmentIds ?? []) facet.equipment.add(id);
      for (const value of option.facets?.execution ?? []) facet.executions.add(value);
      for (const value of option.facets?.range ?? []) facet.ranges.add(value);
      for (const value of option.facets?.grip ?? []) facet.grips.add(value);
      for (const value of option.facets?.resistance ?? []) facet.resistance.add(value);
    }
  }
  return {
    id: exercise.id,
    status: exercise.status,
    ...(exercise.replacedBy ? { replacedBy: exercise.replacedBy } : {}),
    reviewStatus: exercise.reviewStatus,
    familyStatus: exercise.familyStatus,
    name: exercise.name,
    ...(exercise.aliases ? { aliases: exercise.aliases } : {}),
    balance: exercise.balance,
    static: exercise.static,
    variantIds: variants.map((v) => v.id),
    href: `${API_BASE}/exercises/${exercise.id}.json`,
    facets: Object.fromEntries(Object.entries(facet).map(([k, v]) => [k, sorted(v)])) as Record<keyof typeof facet, string[]>,
  };
}

export type IndexEntry = ReturnType<typeof indexEntry>;

export interface Export {
  /** Combined catalogue body (bytes are what a release snapshot freezes). */
  catalog: string;
  /** Current API files keyed by path below /api/v1/, excluding manifest.json. */
  files: Map<string, string>;
}

export function buildExport(catalog: Catalog, release: string): Export {
  const { compositions: definitions } = resolveTunerNames(catalog);
  const head = { schemaVersion: SCHEMA_VERSION, apiVersion: API_VERSION, release };
  const setups = new Map(catalog.setups.map((s) => [s.id, s]));
  const equipment = new Map(catalog.equipment.map((e) => [e.id, e]));
  const variantsByExercise = new Map<string, Variant[]>();
  for (const v of catalog.variants) variantsByExercise.set(v.exerciseId, [...(variantsByExercise.get(v.exerciseId) ?? []), v]);
  const exercises = new Map(catalog.exercises.map((e) => [e.id, e]));
  const variants = catalog.variants.map((v) => exportVariant(exercises.get(v.exerciseId)!, v));
  const sportsAssumptions = {
    profileVersion: catalog.assumptions.profileVersion,
    levelMapping: catalog.assumptions.levelMapping,
    planningTime: catalog.assumptions.planningTime,
    note: 'Shared Sports planning coefficients. They are planning conventions, not measurements or upstream facts.',
    entries: resolveAssumptions(catalog),
  };

  const combined = {
    ...head,
    licensing: LICENSING,
    sources: sourcesBlock(catalog),
    vocabulary: catalog.vocabulary,
    positions: catalog.positions,
    exercises: catalog.exercises.map(exportExercise),
    variants,
    setups: catalog.setups,
    equipment: catalog.equipment,
    composites: catalog.composites,
    compositions: definitions,
    sportsAssumptions,
    sourceMappings: catalog.provenance.importMappings,
  };

  const files = new Map<string, string>();
  files.set('catalog.json', serialize(combined));
  files.set('workbook-mappings.json', serialize({ ...head, mapping: catalog.sportsMapping }));
  files.set('positions.json', serialize({ ...head, positions: catalog.positions }));
  for (const position of catalog.positions) {
    files.set(`positions/${position.id}.json`, serialize({ ...head, position }));
  }
  const compositions = new Map(definitions.map((definition) => [definition.id, definition]));
  files.set('exercises.json', serialize({ ...head, exercises: catalog.exercises.map((e) => indexEntry(e, variantsByExercise.get(e.id) ?? [], setups, compositions.get(e.id))) }));
  for (const exercise of catalog.exercises) {
    const own = variants.filter((v) => v.exerciseId === exercise.id);
    const setupIds = sorted(own.flatMap((v) => v.setups.map((p) => p.setupId)));
    const ownSetups = setupIds.map((id) => setups.get(id)!);
    const composition = compositions.get(exercise.id);
    const compositionEquipment = (composition?.tuners ?? []).flatMap((tuner) => tuner.type === 'choice' ? tuner.options.flatMap((option) => option.equipmentIds ?? []) : []);
    const equipmentIds = sorted([...ownSetups.flatMap((s) => (Array.isArray(s.equipment) ? s.equipment : [])), ...compositionEquipment]);
    files.set(
      `exercises/${exercise.id}.json`,
      serialize({ ...head, exercise: exportExercise(exercise), variants: own, setups: ownSetups, equipment: equipmentIds.map((id) => equipment.get(id)!), composition: composition ?? null }),
    );
  }
  files.set('equipment.json', serialize({ ...head, equipment: catalog.equipment }));
  files.set('variants.json', serialize({ ...head, variants }));
  files.set('setups.json', serialize({ ...head, setups: catalog.setups }));
  files.set('composites.json', serialize({ ...head, composites: catalog.composites }));
  files.set('compositions.json', serialize({ ...head, compositions: definitions }));
  files.set('sports-assumptions.json', serialize({ ...head, sportsAssumptions }));
  return { catalog: serialize(combined), files };
}

export function fileEntry(path: string, body: string | Uint8Array) {
  const bytes = typeof body === 'string' ? Buffer.byteLength(body) : body.byteLength;
  return { path, bytes, sha256: sha256(body) };
}

export function releaseManifest(catalog: Catalog, release: string, catalogBody: string): string {
  return serialize({
    schemaVersion: SCHEMA_VERSION,
    apiVersion: API_VERSION,
    release,
    sources: sourcesBlock(catalog),
    catalog: fileEntry(`${API_BASE}/releases/${release}/catalog.json`, catalogBody),
  });
}
