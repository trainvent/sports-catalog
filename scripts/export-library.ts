import { parseArgs } from 'node:util';
import { readFile, writeFile, mkdtemp, rm, stat, copyFile, chmod, constants } from 'node:fs/promises';
import { resolve, dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { validateWorkbookRequest, WORKBOOK_LIMITS, type WorkbookIssue } from '../lib/workbook/request.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { generateWorkbook, libraryRowValues } from '../lib/workbook/generate.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { scoringRequirements } from '../lib/workbook/scoring-requirements.ts';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORKBOOK_BYTE_LIMIT = 64 * 1024 * 1024;
const PROCESS_OUTPUT_LIMIT = 8 * 1024 * 1024;
const VALIDATION_EXIT = 2;
const USAGE = 'node scripts/export-library.ts --request request.json [--workbook existing.xlsx] --output populated.xlsx [--catalog catalog.json] [--require-scoring] [--check] [--json]';
interface MergeResult { ok: boolean; issues: WorkbookIssue[]; added: number; unchanged: number }
interface ExportResult { ok: boolean; issues: WorkbookIssue[]; exercises?: number; added?: number; unchanged?: number; output?: string; checked?: boolean }

async function main() {
  const { values } = parseArgs({ options: {
    request: { type: 'string' }, workbook: { type: 'string' }, output: { type: 'string' }, catalog: { type: 'string' },
    python: { type: 'string', default: 'python3' }, check: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean' }, 'require-scoring': { type: 'boolean' },
  } });
  const report = (result: ExportResult) => {
    if (values.json) console.log(JSON.stringify(result));
    else {
      for (const issue of result.issues) console.error(`${issue.severity}: ${issue.location}: ${issue.message}`);
      if (result.ok) console.log(result.checked ? `Checked ${result.exercises} exercise definitions; no output written.` : `Wrote ${result.output} (${result.exercises} exercise definitions).`);
    }
    process.exitCode = result.ok ? 0 : VALIDATION_EXIT;
  };
  if (values.help) { console.log(USAGE); return; }
  if (!values.request || (!values.check && !values.output)) throw new Error(USAGE);
  if (values.output && extname(values.output).toLowerCase() !== '.xlsx') throw new Error('Choose a new .xlsx output file.');
  const requestPath = resolve(values.request);
  if ((await stat(requestPath)).size > WORKBOOK_LIMITS.requestBytes) throw new Error('The request exceeds the supported size.');
  let input: unknown;
  try { input = JSON.parse(await readFile(requestPath, 'utf8')); }
  catch { throw new Error('The request must be a readable JSON file.'); }
  const validation = validateWorkbookRequest(input);
  if (!validation.request) { report({ ok: false, issues: validation.issues }); return; }
  const request = validation.request;
  const catalogPath = values.catalog ? resolve(values.catalog) : join(REPO, 'releases', request.catalogRelease, 'catalog.json');
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as WorkbookCatalog;
  const preparation = prepareWorkbook(catalog, request);
  if (values['require-scoring']) {
    preparation.issues.push(...scoringRequirements(preparation));
    preparation.ok = !preparation.issues.some((issue) => issue.severity === 'error');
  }
  if (!preparation.ok) { report({ ok: false, issues: preparation.issues }); return; }
  const output = values.output ? resolve(values.output) : undefined;
  if (output && [requestPath, catalogPath, values.workbook ? resolve(values.workbook) : null].includes(output)) throw new Error('The output must be a new file, separate from every input.');
  if (output && !values.check) {
    try { await stat(output); throw new Error('The output already exists. Choose a new file.'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  const temporary = await mkdtemp(join(tmpdir(), 'sports-catalog-library-'));
  try {
    const staged = join(temporary, 'Library.xlsx');
    let merge: MergeResult | undefined;
    if (values.workbook) {
      const workbookPath = resolve(values.workbook);
      if (extname(workbookPath).toLowerCase() !== '.xlsx') throw new Error('The input workbook must be an .xlsx file.');
      if ((await stat(workbookPath)).size > WORKBOOK_BYTE_LIMIT) throw new Error('The input workbook exceeds the supported size.');
      const rowsPath = join(temporary, 'rows.json');
      const rows = preparation.exercises.map((exercise) => ({
        key: exercise.key,
        values: libraryRowValues(exercise).slice(0, 9),
        metadata: { exerciseId: exercise.exerciseId, variantId: exercise.variantId, setupId: exercise.setupId, configurationKey: exercise.configurationKey, selections: exercise.selections, source: exercise.source },
      }));
      await writeFile(rowsPath, JSON.stringify({ versions: preparation.versions, rows }), { mode: 0o600 });
      const child = spawnSync(values.python!, [join(REPO, 'scripts', 'populate-workbook.py'), '--input', workbookPath, '--rows', rowsPath, '--output', staged], { encoding: 'utf8', maxBuffer: PROCESS_OUTPUT_LIMIT });
      if (child.error) throw new Error('Python 3 could not be started. Install Python 3 or select it with --python.');
      try { merge = JSON.parse(child.stdout) as MergeResult; }
      catch { throw new Error('The workbook could not be inspected. Check that it is a supported XLSX file.'); }
      if (child.status !== 0 || !merge.ok) { report({ ok: false, issues: [...preparation.issues, ...merge.issues] }); return; }
    } else await writeFile(staged, generateWorkbook(preparation), { flag: 'wx', mode: 0o600 });
    if (!values.check) { await chmod(staged, 0o600); await copyFile(staged, output!, constants.COPYFILE_EXCL); }
    report({ ok: true, issues: [...preparation.issues, ...(merge?.issues ?? [])], exercises: preparation.exercises.length, ...(merge ? { added: merge.added, unchanged: merge.unchanged } : {}), ...(values.check ? { checked: true } : { output }) });
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Library export failed.';
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ok: false, issues: [{ location: '$', code: 'export_failed', severity: 'error', message }] }));
  else console.error(message);
  process.exitCode = 1;
});
