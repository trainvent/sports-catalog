import { afterEach, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const temporary: string[] = [];
const request = { version: 1, catalogRelease: '0.4.0', language: 'en', exercises: [{ key: 'pull', variantId: 'pull-up', setupId: 'straight-bar' }] };
const run = (...args: string[]) => spawnSync(process.execPath, ['scripts/export-library.ts', ...args, '--json'], { encoding: 'utf8' });
const directory = async () => { const path = await mkdtemp(join(tmpdir(), 'library-cli-test-')); temporary.push(path); return path; };
afterEach(async () => { await Promise.all(temporary.splice(0).map((path) => rm(path, { recursive: true, force: true }))); });

it('writes a Library file once and refuses to overwrite an existing output', async () => {
  const dir = await directory();
  const input = join(dir, 'request.json');
  const output = join(dir, 'Library.xlsx');
  await writeFile(input, JSON.stringify(request));
  const first = run('--request', input, '--output', output);
  expect(first.status, first.stdout + first.stderr).toBe(0);
  expect(JSON.parse(first.stdout)).toMatchObject({ ok: true, exercises: 1, output });
  const original = await readFile(output);
  const again = run('--request', input, '--output', output);
  expect(again.status).toBe(1);
  expect(JSON.parse(again.stdout).ok).toBe(false);
  expect(await readFile(output)).toEqual(original);
  const merged = run('--request', input, '--workbook', output, '--output', join(dir, 'Merged.xlsx'));
  expect(merged.status, merged.stdout + merged.stderr).toBe(0);
  expect(JSON.parse(merged.stdout)).toMatchObject({ ok: true, added: 0, unchanged: 1 });
  expect(await readFile(output)).toEqual(original);
});

it('checks requests without writing an output and rejects missing references', async () => {
  const dir = await directory();
  const input = join(dir, 'request.json');
  await writeFile(input, JSON.stringify(request));
  const checked = run('--request', input, '--check');
  expect(checked.status).toBe(0);
  expect(JSON.parse(checked.stdout)).toMatchObject({ ok: true, checked: true });
  await writeFile(input, JSON.stringify({ ...request, exercises: [{ key: 'bad', variantId: 'missing', setupId: 'straight-bar' }] }));
  const invalid = run('--request', input, '--check');
  expect(invalid.status).toBe(2);
  expect(JSON.parse(invalid.stdout).issues).toContainEqual(expect.objectContaining({ code: 'missing_variant', severity: 'error' }));
});

it('does not echo malformed private request contents in errors', async () => {
  const dir = await directory();
  const input = join(dir, 'request.json');
  const privateText = 'private-session-notes-never-log';
  await writeFile(input, `{"notes":"${privateText}`);
  const invalid = run('--request', input, '--check');
  expect(invalid.status).toBe(1);
  expect(invalid.stdout + invalid.stderr).not.toContain(privateText);
  expect(JSON.parse(invalid.stdout)).toMatchObject({ ok: false });
});
