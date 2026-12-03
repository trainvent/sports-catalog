import { defineConfig } from 'astro/config';
import { SITE_ORIGIN, LOCALES, DEFAULT_LOCALE } from '../lib/config.ts';

export default defineConfig({
  site: SITE_ORIGIN,
  outDir: '../dist',
  trailingSlash: 'always',
  build: { format: 'directory' },
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
});
