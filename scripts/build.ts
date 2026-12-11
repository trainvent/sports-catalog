/** Full build: validate data, build the Astro site, then add API files, releases and routing files. */
import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { loadCatalog } from '../lib/model/load.ts';
import { checkRetainedIds, validateCatalog } from '../lib/model/validate.ts';
import { oversizedAssets, writeApi } from '../lib/export/assemble.ts';
import { releasedIds } from '../lib/export/releases.ts';
import { writeStaticRouting } from './build-static.ts';
import { writeSitemap } from './build-sitemap.ts';

const OUT = 'dist';
const skipSite = process.argv.includes('--api-only');

const catalog = await loadCatalog();
const issues = [...(await validateCatalog(catalog)), ...checkRetainedIds(catalog, await releasedIds())];
if (issues.length) {
  for (const issue of issues) console.error(`${issue.where}: ${issue.message}`);
  process.exit(1);
}
await rm(OUT, { recursive: true, force: true });
if (!skipSite) {
  execFileSync('npx', ['astro', 'build', '--root', 'site'], { stdio: 'inherit' });
  await writeSitemap(OUT);
}
await writeApi(catalog, OUT);
await writeStaticRouting(OUT);
const oversized = await oversizedAssets(OUT);
if (oversized.length) {
  console.error(`Static assets over the 25 MiB per-file limit:\n${oversized.join('\n')}`);
  process.exit(1);
}
console.log('Build complete.');
