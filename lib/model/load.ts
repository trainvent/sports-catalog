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
  Position,
  Setup,
  ImportMapping,
  ReferenceSource,
  SportsAssumptions,
  SportsMapping,
  SportsSource,
  TranslationReview,
  ExerciseDbSource,
  Variant,
  Vocabulary,
} from './types.ts';

export const DATA_DIR = 'data';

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

export async function loadCatalog(dataDir = DATA_DIR): Promise<Catalog> {
  const [exercises, variants, setups, equipment, composites, compositions, positions] = await Promise.all([
    readRecords<Exercise>(join(dataDir, 'exercises')),
    readRecords<Variant>(join(dataDir, 'variants')),
    readRecords<Setup>(join(dataDir, 'setups')),
    readRecords<Equipment>(join(dataDir, 'equipment')),
    readRecords<Composite>(join(dataDir, 'composites')),
    readRecords<CompositionDefinition>(join(dataDir, 'compositions')),
    readRecords<Position>(join(dataDir, 'positions')),
  ]);
  const vocabulary = stripSchema(await readJson<Vocabulary>(join(dataDir, 'vocabulary/vocabulary.json')));
  const assumptions = stripSchema(await readJson<SportsAssumptions>(join(dataDir, 'sports-assumptions/assumptions.json')));
  const review = stripSchema(await readJson<TranslationReview>(join(dataDir, 'translations/review.json')));
  const sports = await readJson<SportsSource>(join(dataDir, 'sources/sports/source.json'));
  const sportsMapping = stripSchema(await readJson<SportsMapping>(join(dataDir, 'sources/sports/mapping.json')));

  const freeExerciseDb = await readJson<ExerciseDbSource>(join(dataDir, 'sources/free-exercise-db/source.json'));
  const importMappings = await readJson<ImportMapping[]>(join(dataDir, 'sources/free-exercise-db/mapping.json'));
  const references = await readJson<ReferenceSource[]>(join(dataDir, 'sources/references.json'));

  const catalog: Catalog = {
    positions,
    compositions,
    exercises,
    variants,
    setups,
    equipment,
    composites,
    vocabulary,
    assumptions,
    review,
    provenance: { freeExerciseDb, sports, importMappings, references },
    sportsMapping,
  };
  const equipmentById = new Map(equipment.map((e) => [e.id, e]));
  const labels = new Map(vocabulary.labels.map((l) => [l.id, l]));
  for (const setup of setups) setup.name = setupName(setup, equipmentById, labels);
  const byId = <T extends { id: string }>(a: T, b: T) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  exercises.sort(byId);
  variants.sort(byId);
  return catalog;
}
