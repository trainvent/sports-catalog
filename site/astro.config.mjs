import { availableParallelism } from 'node:os';
import { resolve, sep } from 'node:path';
import { defineConfig } from 'astro/config';
import { SITE_ORIGIN, LOCALES, DEFAULT_LOCALE } from '../lib/config.ts';

// Each renderer holds its own catalogue and search index.
const MAX_RENDERERS = 4;
const workers = Math.min(availableParallelism(), MAX_RENDERERS);

export default defineConfig({
  site: SITE_ORIGIN,
  outDir: '../dist',
  trailingSlash: 'always',
  build: { format: 'directory' },
  experimental: { parallelPrerender: workers > 1 && { workers } },
  integrations: [{
    name: 'catalogue-preview',
    hooks: {
      'astro:config:setup'({ command, addMiddleware }) {
        if (command === 'dev') addMiddleware({ order: 'pre', entrypoint: new URL('./src/preview.ts', import.meta.url) });
      },
      'astro:server:setup'({ server }) {
        // JSON loaded with fs is outside Vite's import graph.
        const data = resolve('data');
        server.watcher.add(data);
        server.watcher.on('all', (_, file) => {
          if (file.startsWith(data + sep) && file.endsWith('.json')) {
            server.watcher.emit('change', resolve('site/src/lib/catalog.ts'));
          }
        });
      },
    },
  }],
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
