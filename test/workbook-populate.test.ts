import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { afterEach, expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { buildExport } from '../lib/export/build.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { generateWorkbook, libraryRowValues } from '../lib/workbook/generate.ts';
import { zipFiles } from '../lib/workbook/zip.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';

const catalog = JSON.parse(buildExport(await loadCatalog(), '0.4.0').catalog) as WorkbookCatalog;
const prepare = (variantId: string, setupId: string, language: 'en' | 'de' = 'en') => prepareWorkbook(catalog, { version: 1, catalogRelease: '0.4.0', language, exercises: [{ key: variantId, variantId, setupId }] });
const pull = prepare('pull-up', 'straight-bar');
const dip = prepare('dip-upright', 'parallel-bars');
const folders: string[] = [];
afterEach(async () => { await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true }))); });
function parts(path: string): Record<string, string> {
  return JSON.parse(execFileSync('python3', ['-c', 'import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({n:z.read(n).decode("utf-8") for n in z.namelist()}))', path], { encoding: 'utf8' }));
}
async function fixture(language: 'en' | 'de' = 'en') {
  const folder = await mkdtemp(join(tmpdir(), 'catalog-workbook-'));
  folders.push(folder);
  const input = join(folder, 'input.xlsx'), rows = join(folder, 'rows.json'), output = join(folder, 'output.xlsx');
  await writeFile(input, generateWorkbook(prepare('pull-up', 'straight-bar', language)));
  const original = parts(input);
  original['customXml/unrelated.xml'] = '<?xml version="1.0"?><unrelated keep="exact">retained bytes</unrelated>';
  await writeFile(input, zipFiles(original));
  const run = async (preparation = prepare('dip-upright', 'parallel-bars', language), extra: Record<string, unknown> = {}) => {
    await writeFile(rows, JSON.stringify({ versions: preparation.versions, rows: preparation.exercises.map((entry) => ({ key: entry.key, values: libraryRowValues(entry).slice(0, 9), metadata: { variantId: entry.variantId, setupId: entry.setupId } })), ...extra }));
    const process = spawnSync('python3', ['scripts/populate-workbook.py', '--input', input, '--rows', rows, '--output', output], { encoding: 'utf8' });
    return { exit: process.status, result: JSON.parse(process.stdout) };
  };
  return { input, output, run };
}

it('merges into new output, safely extends the table and preserves every unrelated package part', async () => {
  const { input, output, run } = await fixture();
  const before = await readFile(input);
  const result = await run();
  expect(result).toMatchObject({ exit: 0, result: { ok: true, added: 1, preserved: 1, extendedRows: 1 } });
  expect(await readFile(input)).toEqual(before);
  const original = parts(input), generated = parts(output);
  const changed = new Set(['xl/worksheets/sheet1.xml', 'xl/tables/table1.xml', 'docProps/custom.xml']);
  for (const [name, value] of Object.entries(original)) if (!changed.has(name)) expect(generated[name], name).toBe(value);
  expect(generated['xl/tables/table1.xml']).toContain('ref="A2:M4"');
  expect(generated['xl/worksheets/sheet1.xml']).toContain('catalog:dip-upright|parallel-bars');
  expect(generated['docProps/custom.xml']).toContain('selected catalogue rows only');
});

it('merges German workbooks while preserving German headers, IDs and unrelated parts', async () => {
  const { input, output, run } = await fixture('de');
  const before = await readFile(input);
  expect(await run()).toMatchObject({ exit: 0, result: { ok: true, added: 1 } });
  expect(await readFile(input)).toEqual(before);
  const original = parts(input), merged = parts(output);
  for (const [name, value] of Object.entries(original)) if (!['xl/worksheets/sheet1.xml', 'xl/tables/table1.xml', 'docProps/custom.xml'].includes(name)) expect(merged[name], name).toBe(value);
  expect(merged['xl/workbook.xml']).toContain('Übungsbibliothek');
  expect(merged['xl/tables/table1.xml']).toContain('Standardgewichtsfaktor (% je kg)');
  expect(merged['xl/worksheets/sheet1.xml']).toContain('Drücken');
  expect(merged['xl/worksheets/sheet1.xml']).toContain('catalog:dip-upright|parallel-bars');
});

it('rejects mixed-language table headings rather than rewriting the workbook', async () => {
  const { input, output, run } = await fixture('de');
  const original = parts(input);
  original['xl/tables/table1.xml'] = original['xl/tables/table1.xml']!.replace('name="Übung"', 'name="Exercise"');
  await writeFile(input, zipFiles(original));
  expect(await run()).toMatchObject({ exit: 1, result: { issues: [{ code: 'unsupported_headers' }] } });
  await expect(readFile(output)).rejects.toMatchObject({ code: 'ENOENT' });
});

it('does not overwrite a conflicting ID or create partial output', async () => {
  const { input, output, run } = await fixture();
  const conflicting = structuredClone(pull);
  conflicting.exercises[0]!.name = 'Manually different';
  const before = await readFile(input);
  const result = await run(conflicting);
  expect(result).toMatchObject({ exit: 1, result: { ok: false, issues: [{ code: 'conflicting_id' }] } });
  await expect(readFile(output)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readFile(input)).toEqual(before);
});

it('treats identical selected rows as unchanged and refuses an existing output path', async () => {
  const { input, output, run } = await fixture();
  expect(await run(pull)).toMatchObject({ exit: 0, result: { added: 0, unchanged: 1, extendedRows: 0 } });
  expect(parts(output)['xl/worksheets/sheet1.xml']).toBe(parts(input)['xl/worksheets/sheet1.xml']);
  expect(await run(pull)).toMatchObject({ exit: 1, result: { issues: [{ code: 'output_exists' }] } });
});

it('rejects table growth into other Library content without shifting formulas or cells', async () => {
  const { input, output, run } = await fixture();
  const original = parts(input);
  original['xl/worksheets/sheet1.xml'] = original['xl/worksheets/sheet1.xml']!.replace('</sheetData>', '<row r="4"><c r="A4" t="inlineStr"><is><t>Other section</t></is></c><c r="B4"><f>1+2</f><v>3</v></c></row></sheetData>');
  await writeFile(input, zipFiles(original));
  expect(await run()).toMatchObject({ exit: 1, result: { issues: [{ code: 'table_growth_collision' }] } });
  await expect(readFile(output)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(parts(input)['xl/worksheets/sheet1.xml']).toContain('<f>1+2</f>');
});
