import { env } from 'cloudflare:test';
import type { Env } from '../src/env.ts';

export const testEnv = env as unknown as Env & { TEST_ACCESS_PRIVATE_JWK: string; TEST_ACCESS_PUBLIC_JWK: string };

import { exports } from 'cloudflare:workers';

/** The Worker's default export, invoked in-process. */
export const worker = (exports as unknown as { default: { fetch(request: Request): Promise<Response> } }).default;
