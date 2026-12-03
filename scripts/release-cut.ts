/** Creates releases/{version}/ from the current data. Refuses an existing version. */
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_RELEASE } from '../lib/config.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { buildExport, releaseManifest } from '../lib/export/build.ts';
import { isReleaseVersion, RELEASES_DIR } from '../lib/export/releases.ts';

const version = process.argv[2];
if (!version || !isReleaseVersion(version)) {
  console.error('Usage: npm run release:cut -- <MAJOR.MINOR.PATCH>');
  process.exit(1);
}
if (version !== DATA_RELEASE) {
  console.error(`Set DATA_RELEASE in lib/config.ts to ${version} first, so current routes and the snapshot agree.`);
  process.exit(1);
}
const dir = join(RELEASES_DIR, version);
try {
  await access(dir);
  console.error(`Release ${version} already exists; published releases are append-only.`);
  process.exit(1);
} catch {
  // new version
}
const catalog = await loadCatalog();
const issues = await validateCatalog(catalog);
if (issues.length) {
  for (const issue of issues) console.error(`${issue.where}: ${issue.message}`);
  process.exit(1);
}
const { catalog: body } = buildExport(catalog, version);
await mkdir(dir, { recursive: true });
await writeFile(join(dir, 'catalog.json'), body);
await writeFile(join(dir, 'manifest.json'), releaseManifest(catalog, version, body));
console.log(`Cut release ${version} in ${dir}. Commit it; it is immutable from now on.`);
