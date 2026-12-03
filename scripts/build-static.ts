import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { headersFile, redirectsFile } from './lib/static-routing.ts';

export async function writeStaticRouting(outDir: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, '_headers'), headersFile());
  await writeFile(join(outDir, '_redirects'), redirectsFile());
}

if (import.meta.main) {
  await writeStaticRouting(process.argv[2] ?? 'dist');
}
