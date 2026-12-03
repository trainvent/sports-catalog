import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { buildExport, releaseManifest } from '../lib/export/build.ts';
import { oversizedAssets, ReleaseMismatchError, writeApi } from '../lib/export/assemble.ts';
import type { Catalog } from '../lib/model/types.ts';

let dir: string;
let catalog: Catalog;

async function cut(releases: string, c: Catalog, version: string) {
  const { catalog: body } = buildExport(c, version);
  await mkdir(join(releases, version), { recursive: true });
  await writeFile(join(releases, version, 'catalog.json'), body);
  await writeFile(join(releases, version, 'manifest.json'), releaseManifest(c, version, body));
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'catalog-releases-'));
  catalog = await loadCatalog();
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('retained releases', () => {
  it('exports deterministically', () => {
    expect(buildExport(catalog, '0.1.0').catalog).toBe(buildExport(structuredClone(catalog), '0.1.0').catalog);
  });

  it('deploying newer data retains the older release bytes', async () => {
    const releases = join(dir, 'releases');
    await cut(releases, catalog, '0.1.0');
    const firstOut = join(dir, 'out-1');
    await writeApi(catalog, firstOut, releases, '0.1.0');
    const oldBytes = await readFile(join(firstOut, 'api/v1/releases/0.1.0/catalog.json'));

    const newer = structuredClone(catalog);
    newer.exercises.find((e) => e.id === 'dip')!.description = { en: 'Corrected description.' };
    await cut(releases, newer, '0.1.1');
    const secondOut = join(dir, 'out-2');
    await writeApi(newer, secondOut, releases, '0.1.1');

    expect(await readFile(join(secondOut, 'api/v1/releases/0.1.0/catalog.json'))).toEqual(oldBytes);
    expect(await readFile(join(secondOut, 'api/v1/releases/0.1.0/manifest.json'))).toEqual(await readFile(join(releases, '0.1.0/manifest.json')));
    const manifest = JSON.parse(await readFile(join(secondOut, 'api/v1/manifest.json'), 'utf8'));
    expect(manifest).toMatchObject({ release: '0.1.1', releaseStatus: 'released', downloads: { catalog: '/api/v1/releases/0.1.1/catalog.json' } });
    expect(manifest.releases.map((r: { release: string }) => r.release)).toEqual(['0.1.0', '0.1.1']);
    const current = JSON.parse(await readFile(join(secondOut, 'api/v1/exercises/dip.json'), 'utf8'));
    expect(current.exercise.description.en).toBe('Corrected description.');
  });

  it('refuses to label changed data with an already cut release', async () => {
    const changed = structuredClone(catalog);
    changed.exercises.find((e) => e.id === 'dip')!.description = { en: 'Changed again.' };
    await expect(writeApi(changed, join(dir, 'out-3'), join(dir, 'releases'), '0.1.0')).rejects.toBeInstanceOf(ReleaseMismatchError);
  });

  it('flags static assets over the per-file limit', async () => {
    const out = join(dir, 'sizes');
    await mkdir(out, { recursive: true });
    await writeFile(join(out, 'big.json'), 'x'.repeat(2048));
    await writeFile(join(out, 'small.json'), 'x');
    expect(await oversizedAssets(out, 1024)).toEqual([join(out, 'big.json')]);
  });
});
