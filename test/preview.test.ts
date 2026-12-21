import { createContext } from 'astro/middleware';
import { expect, it } from 'vitest';
import { API_BASE, DEFAULT_LOCALE } from '../lib/config.ts';
import { sha256 } from '../lib/model/load.ts';
import { onRequest } from '../site/src/preview.ts';

async function preview(path: string, method = 'GET') {
  const request = new Request(new URL(path, 'http://localhost'), { method });
  const context = createContext({ request, defaultLocale: DEFAULT_LOCALE });
  const response = await onRequest(context, async () => new Response('Astro page'));
  if (!response) throw new Error('Missing preview response');
  return response;
}

it('redirects the root and leaves localized pages to Astro', async () => {
  expect((await preview('/')).headers.get('location')).toBe(`/${DEFAULT_LOCALE}/`);
  expect(await (await preview('/de/exercises/dip/')).text()).toBe('Astro page');
});

it('serves current downloads and retained releases with the manifest checksums', async () => {
  type Entry = { path: string; sha256: string };
  const manifest: { files: Entry[]; releases: { catalog: Entry }[] } =
    await (await preview(`${API_BASE}/manifest.json`)).json();
  const current = manifest.files.find(({ path }) => path === `${API_BASE}/catalog.json`)!;
  for (const entry of [current, manifest.releases[0]!.catalog]) {
    const response = await preview(entry.path);
    expect(response.status).toBe(200);
    expect(sha256(await response.text())).toBe(entry.sha256);
  }
});

it('only serves known files for read requests', async () => {
  const path = `${API_BASE}/exercises/dip.json`;
  expect(await (await preview(path, 'HEAD')).text()).toBe('');
  expect((await preview(path, 'POST')).status).toBe(405);
  expect((await preview(`${API_BASE}/releases/0.1.0/unknown.json`)).status).toBe(404);
});
