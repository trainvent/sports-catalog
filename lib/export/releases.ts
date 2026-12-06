import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const RELEASES_DIR = 'releases';
export const RELEASE_FILES = ['catalog.json', 'manifest.json'] as const;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function isReleaseVersion(version: string): boolean {
  return SEMVER.test(version);
}

export async function listReleases(dir = RELEASES_DIR): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return [];
  }
  return entries.filter(isReleaseVersion).sort(compareVersions);
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i]! - pb[i]!;
  return 0;
}

/** IDs published in any retained release, by kind. */
export async function releasedIds(dir = RELEASES_DIR): Promise<Record<string, Set<string>>> {
  const ids: Record<string, Set<string>> = {};
  for (const version of await listReleases(dir)) {
    const catalog = JSON.parse(await readFile(join(dir, version, 'catalog.json'), 'utf8')) as Record<string, unknown>;
    for (const kind of ['exercises', 'variants', 'setups', 'equipment', 'composites', 'compositions', 'positions']) {
      const records = catalog[kind];
      if (!Array.isArray(records)) continue;
      ids[kind] ??= new Set();
      for (const record of records as { id: string }[]) ids[kind].add(record.id);
    }
  }
  return ids;
}
