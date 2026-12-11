import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SITE_ORIGIN } from '../lib/config.ts';

const SITEMAP_NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9';

function allowsIndexing(html: string): boolean {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const name = tag.match(/\bname=["']([^"']*)["']/i)?.[1];
    const content = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1];
    if (/^(robots|googlebot)$/i.test(name ?? '') && /\b(noindex|none)\b/i.test(content ?? '')) return false;
  }
  return true;
}

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function writeSitemap(outDir: string): Promise<void> {
  const urls: string[] = [];
  async function visit(directory: string, route: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(file, `${route}${entry.name}/`);
      } else if (entry.name === 'index.html' && allowsIndexing(await readFile(file, 'utf8'))) {
        urls.push(new URL(route, SITE_ORIGIN).href);
      }
    }
  }
  await visit(outDir, '/');
  const entries = urls.sort().map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`);
  await writeFile(join(outDir, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="${SITEMAP_NAMESPACE}">`,
    ...entries,
    '</urlset>',
    '',
  ].join('\n'));
}
