import { loadCatalog } from '../lib/model/load.ts';
import { validateCatalog, checkRetainedIds } from '../lib/model/validate.ts';
import { releasedIds } from '../lib/export/releases.ts';

const catalog = await loadCatalog();
const issues = [...(await validateCatalog(catalog)), ...checkRetainedIds(catalog, await releasedIds())];
for (const issue of issues) console.error(`${issue.where}: ${issue.message}`);
const provisional = catalog.accounting.filter((a) => a.treatment === 'provisional').length;
console.log(
  `${catalog.exercises.length} exercises, ${catalog.variants.length} variants, ${catalog.setups.length} setups, ` +
    `${catalog.equipment.length} equipment, ${catalog.composites.length} composites; ` +
    `${catalog.accounting.length}/${catalog.upstream.source.entries} upstream records accounted for (${provisional} provisional).`,
);
if (issues.length) {
  console.error(`${issues.length} validation issue(s).`);
  process.exit(1);
}
console.log('Catalogue valid.');
