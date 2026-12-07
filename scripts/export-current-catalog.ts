import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { DATA_RELEASE } from '../lib/config.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { validateCatalog, checkRetainedIds } from '../lib/model/validate.ts';
import { releasedIds } from '../lib/export/releases.ts';
import { buildExport } from '../lib/export/build.ts';

const { values } = parseArgs({ options: { output: { type: 'string' } } });
if (!values.output) throw new Error('Use --output /path/current-catalog.json (a new file).');
const catalog = await loadCatalog();
const issues = [...await validateCatalog(catalog), ...checkRetainedIds(catalog, await releasedIds())];
if (issues.length) throw new Error(issues.map((issue) => `${issue.where}: ${issue.message}`).join('\n'));
await writeFile(resolve(values.output), buildExport(catalog, DATA_RELEASE).catalog, { flag: 'wx', mode: 0o600 });
console.log(JSON.stringify({ release: DATA_RELEASE, output: resolve(values.output) }));
