import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

const OUTPUT = join(process.cwd(), '.astro', 'map-preview');
const PORT = 8790;
const HOST = '127.0.0.1';
const ORIGIN = `http://${HOST}:${PORT}`;
const MAP_PATH = '/en/map-prototype/';
const MAX_BUILD_LOG_BYTES = 8 * 1024 * 1024;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.glb': 'model/gltf-binary',
};

console.log('Building the map sketches…');
execFileSync('node_modules/.bin/astro', ['build', '--root', 'site', '--outDir', OUTPUT], {
  env: { ...process.env, SPORTS_MAP_PROTOTYPE: '1' }, maxBuffer: MAX_BUILD_LOG_BYTES,
});
createServer(async (request, response) => {
  const url = new URL(request.url!, ORIGIN);
  if (url.pathname === '/') { response.writeHead(302, { Location: MAP_PATH }); response.end(); return; }
  const file = join(OUTPUT, decodeURIComponent(url.pathname), extname(url.pathname) ? '' : 'index.html');
  if (relative(OUTPUT, file).startsWith('..')) { response.writeHead(404); response.end(); return; }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch { response.writeHead(404); response.end(); }
}).listen(PORT, HOST, () => console.log(`Map sketches: ${ORIGIN}${MAP_PATH}?variant=A`));
