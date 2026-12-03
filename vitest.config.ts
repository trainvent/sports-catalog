import { generateKeyPairSync } from 'node:crypto';
import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

// Throwaway keys for the GitHub App and Access mocks; nothing is committed.
const rsa = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const github = rsa();
const access = rsa();

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node', include: ['test/**/*.test.ts'], environment: 'node', testTimeout: 30_000 } },
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc', environment: 'test' },
            miniflare: {
              bindings: {
                GITHUB_APP_PRIVATE_KEY: github.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
                TEST_ACCESS_PRIVATE_JWK: JSON.stringify(access.privateKey.export({ format: 'jwk' })),
                TEST_ACCESS_PUBLIC_JWK: JSON.stringify(access.publicKey.export({ format: 'jwk' })),
              },
            },
          }),
        ],
        test: { name: 'worker', include: ['worker/test/**/*.test.ts'] },
      },
    ],
  },
});
