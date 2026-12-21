import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { API_BASE, API_VERSION, DATA_RELEASE, MAX_STATIC_ASSET_BYTES, SCHEMA_VERSION } from '../config.ts';
import type { Catalog } from '../model/types.ts';
import { buildExport, fileEntry, serialize, sourcesBlock } from './build.ts';
import { listReleases, RELEASE_FILES, RELEASES_DIR } from './releases.ts';

export class ReleaseMismatchError extends Error {}

export async function prepareApi(catalog: Catalog, releasesDir = RELEASES_DIR, release = DATA_RELEASE) {
  const exported = buildExport(catalog, release);
  const releases = await listReleases(releasesDir);
  const released = releases.includes(release);
  if (released) {
    const frozen = await readFile(join(releasesDir, release, 'catalog.json'), 'utf8');
    if (frozen !== exported.catalog) {
      throw new ReleaseMismatchError(
        `Data differs from the cut release ${release}. Set a new DATA_RELEASE in lib/config.ts before building changed data.`,
      );
    }
  }
  const entries = [...exported.files.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const snapshots = new Map<string, string>();
  const retained = [];
  for (const version of releases) {
    for (const file of RELEASE_FILES) snapshots.set(`releases/${version}/${file}`, join(releasesDir, version, file));
    const catalogBytes = await readFile(join(releasesDir, version, 'catalog.json'));
    retained.push({
      release: version,
      catalog: fileEntry(`${API_BASE}/releases/${version}/catalog.json`, catalogBytes),
      manifest: `${API_BASE}/releases/${version}/manifest.json`,
    });
  }
  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    apiVersion: API_VERSION,
    release,
    releaseStatus: released ? 'released' : 'unreleased',
    sources: sourcesBlock(catalog),
    downloads: { catalog: released ? `${API_BASE}/releases/${release}/catalog.json` : null },
    releases: retained,
    files: entries.map(([path, body]) => fileEntry(`${API_BASE}/${path}`, body)),
  };
  const files = new Map(entries);
  files.set('manifest.json', serialize(manifest));
  return { files, snapshots };
}

export async function writeApi(catalog: Catalog, outDir: string, releasesDir = RELEASES_DIR, release = DATA_RELEASE): Promise<void> {
  const { files, snapshots } = await prepareApi(catalog, releasesDir, release);
  const apiDir = join(outDir, API_BASE.slice(1));
  const directories = new Set([...files.keys(), ...snapshots.keys()].map(dirname));
  for (const directory of directories) await mkdir(join(apiDir, directory), { recursive: true });
  for (const [path, body] of files) await writeFile(join(apiDir, path), body);
  for (const [path, source] of snapshots) await copyFile(source, join(apiDir, path));
}

export async function oversizedAssets(dir: string, limit = MAX_STATIC_ASSET_BYTES): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    if ((await stat(path)).size > limit) found.push(path);
  }
  return found;
}
