/**
 * Append-only release history. Compares releases/ with a trusted base revision
 * (default: HEAD; CI passes the previously published commit) and verifies every
 * snapshot's recorded checksum.
 *   node scripts/check-releases.ts [--base <git-ref>]
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha256 } from '../lib/model/load.ts';
import { listReleases, RELEASES_DIR, RELEASE_FILES } from '../lib/export/releases.ts';

const baseFlag = process.argv.indexOf('--base');
const base = baseFlag > 0 ? process.argv[baseFlag + 1]! : 'HEAD';
const problems: string[] = [];

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

const tree = git(['ls-tree', '-r', base, '--', `${RELEASES_DIR}/`]).trim();
for (const line of tree ? tree.split('\n') : []) {
  const [meta, path] = line.split('\t') as [string, string];
  const blob = meta.split(' ')[2]!;
  let current: string;
  try {
    current = git(['hash-object', path]).trim();
  } catch {
    problems.push(`${path}: published file was deleted or renamed`);
    continue;
  }
  if (current !== blob) problems.push(`${path}: published bytes changed`);
}
const publishedVersions = new Set((tree ? tree.split('\n') : []).map((l) => l.split('\t')[1]!.split('/')[1]!));
for (const version of await listReleases()) {
  for (const file of RELEASE_FILES) {
    try {
      await readFile(join(RELEASES_DIR, version, file));
    } catch {
      problems.push(`${RELEASES_DIR}/${version}/${file}: missing`);
    }
  }
  if (publishedVersions.has(version)) {
    const listed = git(['ls-tree', '--name-only', base, '--', `${RELEASES_DIR}/${version}/`]).trim().split('\n');
    const now = RELEASE_FILES.map((f) => `${RELEASES_DIR}/${version}/${f}`);
    for (const path of now) if (!listed.includes(path)) problems.push(`${path}: added to an already published release`);
  }
  const manifest = JSON.parse(await readFile(join(RELEASES_DIR, version, 'manifest.json'), 'utf8')) as { release: string; catalog: { sha256: string } };
  const body = await readFile(join(RELEASES_DIR, version, 'catalog.json'));
  if (manifest.release !== version) problems.push(`${version}: manifest names release ${manifest.release}`);
  if (manifest.catalog.sha256 !== sha256(body)) problems.push(`${version}: catalog.json does not match its recorded checksum`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Release history intact against ${base}.`);
