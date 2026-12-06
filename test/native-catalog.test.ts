import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { buildExport } from '../lib/export/build.ts';

const ARCHIVED_INPUTS = ['exercises.json', 'overrides.json', 'retired.json'];
let directory: string;
let baseline: Awaited<ReturnType<typeof loadCatalog>>;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'native-sports-catalog-'));
  baseline = await loadCatalog();
  await cp('data', directory, { recursive: true, filter: (file) => !ARCHIVED_INPUTS.some((name) => file.endsWith(join('sources', 'free-exercise-db', name))) });
});
afterAll(() => rm(directory, { recursive: true, force: true }));

it('loads, validates and exports the catalogue without the archived import inputs', async () => {
  const native = await loadCatalog(directory);
  expect(await validateCatalog(native)).toEqual([]);
  expect(buildExport(native, '0.4.0')).toEqual(buildExport(baseline, '0.4.0'));
});

it('uses edits to a native record instead of reconstructing it from the source snapshot', async () => {
  const file = join(directory, 'exercises/fedb-hammer-curls.json');
  const text = await readFile(file, 'utf8');
  try {
    const record = JSON.parse(text);
    record.name.en = 'Edited local curl';
    await writeFile(file, JSON.stringify(record));
    const native = await loadCatalog(directory);
    expect(native.exercises.filter((exercise) => exercise.id === record.id)).toHaveLength(1);
    expect(native.exercises.find((exercise) => exercise.id === record.id)!.name.en).toBe('Edited local curl');
    expect(await validateCatalog(native)).toEqual([]);
  } finally { await writeFile(file, text); }
});
