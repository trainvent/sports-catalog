import { parseArgs } from 'node:util';
import { resolve, dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdtemp, rm, stat, copyFile, chmod, constants } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { LIMITS } from '../lib/workbook/scoring/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'node scripts/fill-scoring.ts --workbook input.xlsx --output output.xlsx [--bindings bindings.json] [--check] [--json]';
async function main() {
  const { values } = parseArgs({ options: { workbook: { type: 'string' }, output: { type: 'string' }, bindings: { type: 'string' }, python: { type: 'string', default: 'python3' }, check: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean' } } });
  if (values.help) { console.log(USAGE); return; }
  if (!values.workbook || (!values.output && !values.check)) throw new Error(USAGE);
  const input = resolve(values.workbook), output = values.output ? resolve(values.output) : undefined;
  if (extname(input).toLowerCase() !== '.xlsx' || output && (extname(output).toLowerCase() !== '.xlsx' || output === input)) throw new Error('Use an XLSX input and a separate new XLSX output.');
  if ((await stat(input)).size > LIMITS.bytes) throw new Error('The workbook exceeds the supported size.');
  const reportPath = output?.replace(/\.xlsx$/i, '.scoring.json');
  if (!values.check) for (const path of [output!, reportPath!]) { try { await stat(path); throw new Error(`Output already exists: ${path}`); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; } }
  const temporary = await mkdtemp(join(tmpdir(), 'catalog-scoring-')), created: string[] = [];
  const run = (binary: string, args: string[]) => { const result = spawnSync(binary, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }); if (result.error) throw result.error; return result; };
  try {
    const metadata = run(values.python!, [join(ROOT, 'scripts/scoring-package.py'), '--metadata', input]);
    if (metadata.status !== 0) throw new Error('The workbook package or catalogue provenance is invalid.');
    const metaPath = join(temporary, 'package.json'), bindingPath = join(temporary, 'bindings.json'), authored = join(temporary, 'authored.xlsx'), staged = join(temporary, 'Scored.xlsx'), resultPath = join(temporary, 'result.json');
    await writeFile(metaPath, metadata.stdout);
    if (values.bindings && (await stat(resolve(values.bindings))).size > 512 * 1024) throw new Error('The bindings file is too large.');
    const bindingBytes = values.bindings ? await readFile(resolve(values.bindings)) : Buffer.from('{"version":1}');
    await writeFile(bindingPath, bindingBytes);
    const child = run(process.execPath, [join(ROOT, 'scripts/fill-scoring-workbook.mjs'), input, metaPath, bindingPath, authored, resultPath, values.check ? 'check' : 'write']);
    let result;
    try { result = JSON.parse(await readFile(resultPath, 'utf8')); } catch { throw new Error('The spreadsheet authoring runtime could not complete scoring generation.'); }
    if (child.status !== 0 || !result.ok) { console.log(JSON.stringify(result)); process.exitCode = 2; return; }
    const report = { ...result, inputSha256: createHash('sha256').update(await readFile(input)).digest('hex'), bindingsSha256: createHash('sha256').update(bindingBytes).digest('hex') };
    if (!values.check) {
      const restored = run(values.python!, [join(ROOT, 'scripts/scoring-package.py'), '--source', input, '--authored', authored, '--output', staged]);
      if (restored.status !== 0) throw new Error('The original workbook provenance could not be preserved.');
      await chmod(staged,0o600);
      await copyFile(staged, output!, constants.COPYFILE_EXCL); created.push(output!);
      await writeFile(reportPath!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx', mode: 0o600 }); created.push(reportPath!);
    }
    console.log(JSON.stringify({ ok: true, version: 1, calculations: result.calculations, sessions: result.sessions, complete:result.complete,warnings:result.warnings, ...(values.check ? { checked: true } : { output, report: reportPath }) }));
  } catch (error) { for (const path of created) await rm(path); throw error; }
  finally { await rm(temporary, { recursive: true, force: true }); }
}
main().catch((error: unknown) => { console.log(JSON.stringify({ ok: false, issues: [{ location: '$', code: 'scoring_failed', message: error instanceof Error ? error.message : 'Scoring generation failed.' }] })); process.exitCode = 1; });
