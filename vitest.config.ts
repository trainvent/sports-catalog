import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node', include: ['test/**/*.test.ts'], environment: 'node', testTimeout: 30_000 } },
      {
        plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc', environment: 'test' } })],
        test: { name: 'worker', include: ['worker/test/**/*.test.ts'] },
      },
    ],
  },
});
