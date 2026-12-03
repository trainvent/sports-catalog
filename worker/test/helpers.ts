import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { testEnv as env, worker } from './test-env.ts';
import type { IntentRecord } from '../src/intake/request-intent.ts';

export const ORIGIN = 'https://trnvnt.com';
let counter = 0;

export function uniqueIp(): string {
  counter++;
  return `203.0.113.${counter % 250}`;
}

export function key(name: string): string {
  return `test-key-${name}-0123456789`;
}

export function body(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'correction',
    entryId: 'muscle-up',
    text: 'The ring variant should mention the false grip earlier.',
    email: 'Someone@Example.org',
    language: 'en',
    captcha: `valid-${crypto.randomUUID()}`,
    idempotencyKey: key(crypto.randomUUID().slice(0, 8)),
    ...overrides,
  };
}

export function post(payload: unknown, init: { origin?: string | null; ip?: string; contentType?: string; raw?: string } = {}) {
  const headers = new Headers({ 'Content-Type': init.contentType ?? 'application/json', 'CF-Connecting-IP': init.ip ?? uniqueIp() });
  if (init.origin !== null) headers.set('Origin', init.origin ?? ORIGIN);
  return worker.fetch(new Request(`${ORIGIN}/api/requests`, { method: 'POST', headers, body: init.raw ?? JSON.stringify(payload) }));
}

export function intent(idempotencyKey: string) {
  return env.REQUESTS.get(env.REQUESTS.idFromName(idempotencyKey));
}

export function queue() {
  return env.QUEUE.get(env.QUEUE.idFromName('index'));
}

export async function record(idempotencyKey: string): Promise<IntentRecord | undefined> {
  return runInDurableObject(intent(idempotencyKey), (_instance, state) => state.storage.get<IntentRecord>('record'));
}

export async function alarmAt(idempotencyKey: string): Promise<number | null> {
  return runInDurableObject(intent(idempotencyKey), (_instance, state) => state.storage.getAlarm());
}

/** Moves the test clock to the scheduled alarm and runs it. */
export async function fireAlarm(idempotencyKey: string, setNow: (t: number) => void): Promise<boolean> {
  const at = await alarmAt(idempotencyKey);
  if (at === null) return false;
  setNow(at);
  return runDurableObjectAlarm(intent(idempotencyKey));
}

/** Fires alarms until the predicate holds for the stored record (or it is purged). */
export async function fireUntil(
  idempotencyKey: string,
  setNow: (t: number) => void,
  done: (r: IntentRecord | undefined) => boolean,
  limit = 20,
): Promise<IntentRecord | undefined> {
  for (let i = 0; i < limit; i++) {
    const current = await record(idempotencyKey);
    if (done(current)) return current;
    if (!(await fireAlarm(idempotencyKey, setNow))) break;
  }
  const final = await record(idempotencyKey);
  if (!done(final)) throw new Error(`condition not reached; state ${final?.state}`);
  return final;
}
