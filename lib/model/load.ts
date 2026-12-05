import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setupName } from './setup-name.ts';
import type { CompositionDefinition } from './composition.ts';
import type {
  Catalog,
  Composite,
  Equipment,
  Exercise,
  ProvisionalOverride,
  Setup,
  SourceAccount,
  SourceOverride,
  SportsAssumptions,
  SportsMapping,
  SportsSource,
  TranslationReview,
  UpstreamRecord,
  UpstreamSource,
  Variant,
  Vocabulary,
} from './types.ts';

export const DATA_DIR = 'data';
const UPSTREAM_DIR = 'sources/free-exercise-db';

export class CatalogLoadError extends Error {}

async function readJson<T>(path: string): Promise<T> {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new CatalogLoadError(`${path}: invalid JSON (${(error as Error).message})`);
  }
}

async function readRecords<T extends { id: string }>(dir: string): Promise<T[]> {
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
  const records: T[] = [];
  for (const file of files) {
    const { $schema: _schema, ...record } = await readJson<T & { $schema?: string }>(join(dir, file));
    if (`${record.id}.json` !== file) {
      throw new CatalogLoadError(`${join(dir, file)}: file name must match id "${record.id}"`);
    }
    records.push(record as unknown as T);
  }
  return records;
}

function stripSchema<T>(value: T & { $schema?: string }): T {
  const { $schema: _schema, ...rest } = value;
  return rest as T;
}

export function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

export function provisionalIdBase(prefix: string, sourceId: string): string {
  const slug = sourceId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${prefix}${slug}`;
}

/** Deterministic IDs from exact, case-sensitive source IDs; colliding slugs get a hash suffix. */
export function provisionalIds(prefix: string, sourceIds: string[]): Map<string, string> {
  const bySlug = new Map<string, string[]>();
  for (const id of sourceIds) {
    const base = provisionalIdBase(prefix, id);
    bySlug.set(base, [...(bySlug.get(base) ?? []), id]);
  }
  const result = new Map<string, string>();
  for (const [base, ids] of bySlug) {
    for (const id of ids) {
      result.set(id, ids.length === 1 ? base : `${base}-${sha256(id).slice(0, 6)}`);
    }
  }
  return result;
}

export async function loadCatalog(dataDir = DATA_DIR): Promise<Catalog> {
  const [exercises, variants, setups, equipment, composites, compositions] = await Promise.all([
    readRecords<Exercise>(join(dataDir, 'exercises')),
    readRecords<Variant>(join(dataDir, 'variants')),
    readRecords<Setup>(join(dataDir, 'setups')),
    readRecords<Equipment>(join(dataDir, 'equipment')),
    readRecords<Composite>(join(dataDir, 'composites')),
    readRecords<CompositionDefinition>(join(dataDir, 'compositions')),
  ]);
  const vocabulary = stripSchema(await readJson<Vocabulary>(join(dataDir, 'vocabulary/vocabulary.json')));
  const assumptions = stripSchema(await readJson<SportsAssumptions>(join(dataDir, 'sports-assumptions/assumptions.json')));
  const review = stripSchema(await readJson<TranslationReview>(join(dataDir, 'translations/review.json')));
  const sports = await readJson<SportsSource>(join(dataDir, 'sources/sports/source.json'));
  const sportsMapping = stripSchema(await readJson<SportsMapping>(join(dataDir, 'sources/sports/mapping.json')));

  const upstreamDir = join(dataDir, UPSTREAM_DIR);
  const source = await readJson<UpstreamSource>(join(upstreamDir, 'source.json'));
  const snapshot = await readFile(join(upstreamDir, source.snapshotFile));
  const snapshotSha256 = sha256(snapshot);
  const records = (JSON.parse(snapshot.toString('utf8')) as UpstreamRecord[])
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const overrides = await readJson<ProvisionalOverride[]>(join(upstreamDir, 'retired.json'));
  const refinements = (await readJson<{ entries: SourceOverride[] }>(join(upstreamDir, 'overrides.json'))).entries;

  const catalog: Catalog = {
    compositions,
    exercises,
    variants,
    setups,
    equipment,
    composites,
    vocabulary,
    assumptions,
    review,
    upstream: { source, records, snapshotSha256, overrides: refinements },
    sports,
    sportsMapping,
    accounting: [],
  };
  const equipmentById = new Map(equipment.map((e) => [e.id, e]));
  const labels = new Map(vocabulary.labels.map((l) => [l.id, l]));
  for (const setup of setups) setup.name = setupName(setup, equipmentById, labels);
  addProvisionalImports(catalog, overrides);
  return catalog;
}

/**
 * Represent every upstream record. A record claimed as an exact source by a
 * curated variant is accounted for there; every other record becomes one
 * unreviewed exercise + variant + compatible source setup, carrying only the
 * source facts that map explicitly. Unsupported fields stay unknown.
 */
export function addProvisionalImports(catalog: Catalog, overrides: ProvisionalOverride[]): void {
  const { source, records } = catalog.upstream;
  const claims = exactClaims(catalog);
  const ids = provisionalIds(source.provisionalIdPrefix, records.map((r) => r.id));
  const muscleBySourceTerm = new Map<string, string>();
  for (const muscle of catalog.vocabulary.muscles) {
    for (const term of muscle.sourceTerms) muscleBySourceTerm.set(term, muscle.id);
  }
  const setupBySourceTerm = new Map<string | null, string>();
  for (const setup of catalog.setups) {
    for (const term of setup.sourceTerms ?? []) setupBySourceTerm.set(term, setup.id);
  }
  const overrideBySource = new Map(overrides.map((o) => [o.sourceId, o]));
  const refinementBySource = new Map(catalog.upstream.overrides.map((o) => [o.sourceId, o]));
  const accounting: SourceAccount[] = [];

  for (const record of records) {
    const id = ids.get(record.id)!;
    const claimed = claims.get(record.id);
    const override = overrideBySource.get(record.id);
    const muscles = (terms: string[]) =>
      terms.map((term) => {
        const muscle = muscleBySourceTerm.get(term);
        if (!muscle) throw new CatalogLoadError(`${source.id}/${record.id}: unmapped muscle term "${term}"`);
        return muscle;
      });
    const refinement = refinementBySource.get(record.id);
    const setupId = refinement?.setupId ?? setupBySourceTerm.get(record.equipment);
    if (!setupId) throw new CatalogLoadError(`${source.id}/${record.id}: unmapped equipment "${record.equipment}"`);
    const sourceRef = { source: source.id, sourceId: record.id, relation: 'exact' as const };

    if (claimed && !override) {
      accounting.push({ source: source.id, sourceId: record.id, treatment: 'curated', targets: claimed });
      continue;
    }
    const exercise: Exercise = {
      id,
      status: 'active',
      reviewStatus: 'unreviewed',
      familyStatus: 'unresolved',
      name: { en: refinement?.name ?? record.name },
      ...(refinement?.name ? { aliases: { en: [record.name] } } : {}),
      balance: null,
      static: 'unknown',
      ...(record.force ? { sourceForce: record.force } : {}),
      sources: [sourceRef],
    };
    const variant: Variant = {
      id,
      exerciseId: id,
      status: 'active',
      reviewStatus: 'unreviewed',
      name: { en: refinement?.name ?? record.name },
      execution: 'unknown',
      range: 'unknown',
      grip: 'unknown',
      unit: 'unknown',
      countBasis: 'unknown',
      loadConvention: 'unknown',
      level: record.level,
      primaryMuscles: muscles(record.primaryMuscles),
      secondaryMuscles: muscles(record.secondaryMuscles),
      // Blank upstream steps carry no text; the snapshot keeps the original array.
      instructions: { en: record.instructions.filter((step) => step.trim() !== '') },
      setups: [{ setupId, reviewStatus: 'unreviewed' }],
      sources: [sourceRef],
    };
    if (override) {
      Object.assign(exercise, { status: 'deprecated', replacedBy: override.replacedBy.exercises });
      Object.assign(variant, { status: 'deprecated', replacedBy: override.replacedBy.variants });
    }
    catalog.exercises.push(exercise);
    catalog.variants.push(variant);
    accounting.push({
      source: source.id,
      sourceId: record.id,
      treatment: override ? 'deprecated' : 'provisional',
      targets: [
        { kind: 'exercise', id },
        { kind: 'variant', id },
        ...(claimed ?? []),
      ],
    });
  }
  const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  catalog.exercises.sort(byId);
  catalog.variants.sort(byId);
  catalog.accounting = accounting;
}

function exactClaims(catalog: Catalog): Map<string, { kind: 'variant'; id: string }[]> {
  const claims = new Map<string, { kind: 'variant'; id: string }[]>();
  for (const variant of catalog.variants) {
    for (const ref of variant.sources) {
      if (ref.source === 'free-exercise-db' && ref.relation === 'exact') {
        claims.set(ref.sourceId, [...(claims.get(ref.sourceId) ?? []), { kind: 'variant', id: variant.id }]);
      }
    }
  }
  return claims;
}
