/**
 * Step-0 routing matrix against local Wrangler. Run after a build:
 *   node scripts/check-routing.ts [--port 8799]
 * The Worker adds X-Worker-Invoked only when ROUTING_PROBE=1, so its absence
 * proves a response came from Static Assets without running Worker code.
 */
import { spawn } from 'node:child_process';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { API_BASE, CACHE_CURRENT, CACHE_IMMUTABLE, CACHE_NONE, DEFAULT_LOCALE, LOCALES, SPONSOR_CONTACT, SPONSOR_URL } from '../lib/config.ts';

const portFlag = process.argv.indexOf('--port');
const port = portFlag > 0 ? Number(process.argv[portFlag + 1]) : 8799;
const base = `http://127.0.0.1:${port}`;

interface Case {
  name: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  expect: {
    status: number;
    worker: boolean;
    contentType?: RegExp;
    cache?: string;
    cors?: boolean;
    location?: string;
    allow?: string;
    errorCode?: string;
    contains?: string[];
  };
}

async function firstFile(dir: string): Promise<string> {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  if (!files[0]) throw new Error(`No JSON in ${dir}`);
  return files[0];
}

async function firstRelease(dir: string): Promise<string | undefined> {
  try {
    return (await readdir(dir)).sort()[0];
  } catch {
    return undefined;
  }
}

const json = /^application\/json/;
const html = /^text\/html/;
const navigate = { Accept: 'text/html,application/xhtml+xml', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };

async function cases(dist: string): Promise<Case[]> {
  const entry = `${API_BASE}/exercises/${await firstFile(join(dist, 'api/v1/exercises'))}`;
  const index = `${API_BASE}/exercises.json`;
  const release = await firstRelease(join(dist, 'api/v1/releases'));
  const missing = `${API_BASE}/exercises/does-not-exist.json`;
  const list: Case[] = [];
  const position = `${API_BASE}/positions/${await firstFile(join(dist, 'api/v1/positions'))}`;
  for (const path of [index, entry, `${API_BASE}/compositions.json`, `${API_BASE}/positions.json`, position]) {
    list.push(
      { name: `GET ${path}`, method: 'GET', path, expect: { status: 200, worker: false, contentType: json, cache: CACHE_CURRENT, cors: true } },
      { name: `HEAD ${path}`, method: 'HEAD', path, expect: { status: 200, worker: false, contentType: json, cache: CACHE_CURRENT, cors: true } },
      // Static Assets answers every non-GET/HEAD method on an existing file itself (ADR 0001).
      ...['OPTIONS', 'POST', 'PUT', 'DELETE'].map((method): Case => ({
        name: `${method} ${path} (platform 405)`,
        method,
        path,
        expect: { status: 405, worker: false, cors: true },
      })),
    );
  }
  if (release) {
    const path = `${API_BASE}/releases/${release}/catalog.json`;
    list.push({ name: `GET ${path}`, method: 'GET', path, expect: { status: 200, worker: false, contentType: json, cache: CACHE_IMMUTABLE, cors: true } });
    list.push({ name: `GET missing release`, method: 'GET', path: `${API_BASE}/releases/0.0.0-missing/catalog.json`, expect: { status: 404, worker: true, contentType: json, cache: CACHE_NONE, cors: true, errorCode: 'not_found' } });
  }
  list.push(
    { name: 'GET missing JSON', method: 'GET', path: missing, expect: { status: 404, worker: true, contentType: json, cache: CACHE_NONE, cors: true, errorCode: 'not_found' } },
    { name: 'HEAD missing JSON', method: 'HEAD', path: missing, expect: { status: 404, worker: true, contentType: json, cors: true } },
    { name: 'OPTIONS missing JSON', method: 'OPTIONS', path: missing, expect: { status: 204, worker: true, cors: true } },
    { name: 'POST missing JSON', method: 'POST', path: missing, expect: { status: 405, worker: true, contentType: json, cors: true } },
    { name: 'navigate missing API path', method: 'GET', path: `${API_BASE}/nope`, headers: navigate, expect: { status: 404, worker: true, contentType: json, errorCode: 'not_found' } },
    { name: 'navigate missing API dir', method: 'GET', path: `${API_BASE}/exercises/`, headers: navigate, expect: { status: 404, worker: true, contentType: json } },
    { name: 'navigate API root', method: 'GET', path: `${API_BASE}/`, headers: navigate, expect: { status: 404, worker: true, contentType: json } },
    { name: 'navigate missing page', method: 'GET', path: `/${DEFAULT_LOCALE}/no-such-page/`, headers: navigate, expect: { status: 404, worker: true, contentType: html } },
    { name: 'root redirect', method: 'GET', path: '/', headers: navigate, expect: { status: 308, worker: false, location: `/${DEFAULT_LOCALE}/` } },
    { name: 'HEAD root redirect', method: 'HEAD', path: '/', expect: { status: 308, worker: false, location: `/${DEFAULT_LOCALE}/` } },
    { name: 'localized home', method: 'GET', path: `/${DEFAULT_LOCALE}/`, headers: navigate, expect: { status: 200, worker: false, contentType: html } },
    { name: 'sitemap', method: 'GET', path: '/sitemap.xml', expect: { status: 200, worker: false, contentType: /^(application|text)\/xml/ } },
    { name: 'GET requests endpoint', method: 'GET', path: '/api/requests', expect: { status: 405, worker: true, contentType: json, cache: CACHE_NONE } },
    { name: 'POST requests from another origin', method: 'POST', path: '/api/requests', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, expect: { status: 403, worker: true, contentType: json, cache: CACHE_NONE } },
    // wrangler dev rewrites the host to the route's; host refusal is covered by worker/test/admin.test.ts.
    { name: 'admin without Access assertion', method: 'GET', path: '/api/admin/requests', expect: { status: 403, worker: true, contentType: json, cache: CACHE_NONE } },
  );
  for (const locale of LOCALES) {
    const page = `/${locale}/export/`;
    const staticPage = { status: 200, worker: false, contentType: html };
    list.push(
      { name: `${locale} About page credits and sources`, method: 'GET', path: `/${locale}/about/`, headers: navigate,
        expect: { ...staticPage, contains: ['Leon Marquardt', 'OpenAI Codex', 'id="sources"', 'Diego Luján García', 'OpenGym3D', 'Free Exercise DB', `href="/${locale}/contribute/"`] } },
      { name: `${locale} legacy sources redirect`, method: 'GET', path: `/${locale}/sources/`, headers: navigate,
        expect: { ...staticPage, contains: [`url=/${locale}/about/#sources`] } },
      { name: `${locale} catalogue links to export list and support page`, method: 'GET', path: `/${locale}/`, headers: navigate,
        expect: { ...staticPage, contains: [`href="${page}#library"`, `href="/${locale}/sponsors/"`] } },
      { name: `${locale} support page links to institutional contact and GitHub Sponsors`, method: 'GET', path: `/${locale}/sponsors/`, headers: navigate,
        expect: { ...staticPage, contains: [`href="mailto:${SPONSOR_CONTACT}"`, `href="${SPONSOR_URL}"`] } },
      { name: `${locale} planner includes export list`, method: 'GET', path: page, headers: navigate,
        expect: { ...staticPage, contains: ['data-mode="library" aria-current="true"', 'data-training hidden', 'data-list-entries', 'data-export-download'] } },
      { name: `${locale} export file picker uses the page language`, method: 'GET', path: page, headers: navigate,
        expect: { ...staticPage, contains: locale === 'de' ? ['Datei auswählen', 'Keine Datei ausgewählt'] : ['Choose file', 'No file selected'] } },
      { name: `${locale} legacy export list redirect`, method: 'GET', path: `/${locale}/export-list/`, headers: navigate,
        expect: { ...staticPage, contains: [`url=${page}#library`] } },
    );
  }
  return list;
}

function check(c: Case, res: Response, body: string): string[] {
  const failures: string[] = [];
  const e = c.expect;
  const h = res.headers;
  if (res.status !== e.status) failures.push(`status ${res.status} != ${e.status}`);
  const invoked = h.get('x-worker-invoked') === '1';
  if (invoked !== e.worker) failures.push(e.worker ? 'expected Worker response' : 'Worker code ran for a static read');
  if (e.contentType && !e.contentType.test(h.get('content-type') ?? '')) failures.push(`content-type ${h.get('content-type')}`);
  if (e.cache && h.get('cache-control') !== e.cache) failures.push(`cache-control "${h.get('cache-control')}" != "${e.cache}"`);
  if (e.cors && h.get('access-control-allow-origin') !== '*') failures.push('missing CORS allow-origin');
  if (e.allow && h.get('allow') !== e.allow) failures.push(`allow "${h.get('allow')}"`);
  for (const text of e.contains ?? []) {
    if (!body.includes(text)) failures.push(`missing ${text}`);
  }
  if (e.location) {
    const loc = h.get('location') ?? '';
    if (new URL(loc, base).pathname !== e.location) failures.push(`location "${loc}"`);
  }
  if (e.errorCode && c.method !== 'HEAD') {
    try {
      const code = JSON.parse(body)?.error?.code;
      if (code !== e.errorCode) failures.push(`error code ${code}`);
    } catch {
      failures.push('error body is not JSON');
    }
  }
  if (e.status === 200 && c.method === 'GET' && e.contentType === json && !h.get('etag')) failures.push('missing ETag validator');
  return failures;
}

async function serverResponds(): Promise<boolean> {
  try {
    await fetch(`${base}/`, { redirect: 'manual' });
    return true;
  } catch {
    return false;
  }
}

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(`${base}/${DEFAULT_LOCALE}/`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error('wrangler dev did not start');
}

const FIXTURE_RELEASE = '0.0.0';

/** Without a cut release, a temporary fixture proves the immutable cache rule. */
async function ensureReleaseFixture(dist: string): Promise<string | undefined> {
  if (await firstRelease(join(dist, 'api/v1/releases'))) return undefined;
  const dir = join(dist, 'api/v1/releases', FIXTURE_RELEASE);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'catalog.json'), '{"release":"0.0.0"}\n');
  return dir;
}

async function main(): Promise<void> {
  const dist = 'dist';
  const fixture = await ensureReleaseFixture(dist);
  if (await serverResponds()) throw new Error(`Port ${port} is already in use; stop the other server first.`);
  const child = spawn('node_modules/.bin/wrangler', ['dev', '--port', String(port), '--ip', '127.0.0.1', '--var', 'ROUTING_PROBE:1', '--show-interactive-dev-session=false'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  const stop = () => {
    try {
      process.kill(-child.pid!, 'SIGTERM');
    } catch {
      // already gone
    }
  };
  process.on('exit', stop);
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  let failed = 0;
  try {
    await waitForServer();
    for (const c of await cases(dist)) {
      const res = await fetch(base + c.path, { method: c.method, headers: c.headers, redirect: 'manual' });
      const body = c.method === 'HEAD' ? '' : await res.text();
      const failures = check(c, res, body);
      if (failures.length) failed++;
      console.log(`${failures.length ? 'FAIL' : 'ok  '} ${c.name}${failures.length ? ' — ' + failures.join('; ') : ''}`);
    }
  } catch (error) {
    console.error(log);
    throw error;
  } finally {
    stop();
    if (fixture) await rm(fixture, { recursive: true, force: true });
  }
  if (failed) {
    console.error(`${failed} routing case(s) failed.`);
    process.exit(1);
  }
  console.log('Routing matrix passed.');
}

await main();
