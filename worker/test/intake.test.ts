import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock } from '../src/intake/clock.ts';
import { resetGithubTokenCache } from '../src/intake/github.ts';
import { DELIVERY_RETRY_DELAYS_MS, MAX_BODY_BYTES, RECONCILE_DELAYS_MS, RETENTION_MS } from '../src/intake/limits.ts';
import { setAlertSender, type Alert } from '../src/intake/notify.ts';
import type { IntentRecord } from '../src/intake/request-intent.ts';
import { installMocks, type MockServices } from './mocks.ts';
import { alarmAt, body, fireAlarm, fireUntil, intent, post, queue, record, uniqueIp } from './helpers.ts';

let mocks: MockServices;
let clock: number;
let alerts: Alert[];
const setNow = (t: number) => {
  clock = t;
};

beforeEach(() => {
  mocks = installMocks();
  clock = Date.UTC(2027, 0, 10, 12);
  setClock(() => clock);
  alerts = [];
  setAlertSender(async (_env, alert) => {
    alerts.push(alert);
  });
  resetGithubTokenCache();
});
afterEach(() => {
  vi.unstubAllGlobals();
  resetClock();
  setAlertSender(undefined);
});

describe('POST /api/requests', () => {
  it('verifies the CAPTCHA, creates one private issue and returns an opaque receipt', async () => {
    const payload = body();
    const res = await post(payload);
    expect(res.status).toBe(200);
    const receipt = (await res.json()) as Record<string, string>;
    expect(receipt).toMatchObject({ status: 'received', message: 'Request received for private review.' });
    expect(receipt.reference).toMatch(/^R-[A-Z2-9]{16}$/);
    expect(Date.parse(receipt.expiresAt!)).toBe(clock + RETENTION_MS);
    expect(JSON.stringify(receipt)).not.toContain('github.com');
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    expect(mocks.siteverifyBodies[0]!.get('sitekey')).toBe('10000000-ffff-ffff-ffff-000000000001');
    expect(mocks.createCalls).toBe(1);
    const issue = mocks.issues[0]!;
    expect(issue.body).toContain(`<!-- sports-catalog-request:${receipt.reference} -->`);
    expect(issue.body).toContain('The ring variant should mention the false grip earlier.');
    expect(issue.body.toLowerCase()).not.toContain('someone@example.org');
    expect(mocks.tokenRequests[0]).toEqual({ repositories: ['catalog-triage'], permissions: { issues: 'write' } });

    const stored = await record(payload.idempotencyKey);
    expect(stored).toMatchObject({ state: 'delivered', issue: { number: 1 } });
    expect(stored!.submission.email).toBe('someone@example.org');
    expect(JSON.stringify(stored)).not.toContain(payload.captcha);
  });

  it('returns the saved receipt for a retry without re-verifying the used proof', async () => {
    const payload = body();
    const first = (await (await post(payload)).json()) as { reference: string };
    const retry = await post(payload);
    expect(retry.status).toBe(200);
    expect(((await retry.json()) as { reference: string }).reference).toBe(first.reference);
    expect(mocks.siteverifyCalls).toBe(1);
    expect(mocks.createCalls).toBe(1);
  });

  it('rejects reuse of a key with different content', async () => {
    const payload = body();
    await post(payload);
    const res = await post({ ...payload, text: 'Something else entirely, please.' });
    expect(res.status).toBe(409);
    expect(mocks.createCalls).toBe(1);
  });

  it('treats a different email as different content', async () => {
    const payload = body();
    await post(payload);
    expect((await post({ ...payload, email: 'other@example.org' })).status).toBe(409);
  });

  it('rejects an already used CAPTCHA proof for a new request', async () => {
    const first = body();
    await post(first);
    const res = await post(body({ captcha: first.captcha }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('captcha_failed');
    expect(mocks.createCalls).toBe(1);
  });

  it('rejects invalid proofs and stores nothing', async () => {
    const payload = body({ captcha: 'forged' });
    expect((await post(payload)).status).toBe(400);
    expect(await record(payload.idempotencyKey)).toBeUndefined();
  });

  it('keeps the draft recoverable when the verifier is unavailable', async () => {
    mocks.captchaDown = true;
    const payload = body();
    const res = await post(payload);
    expect(res.status).toBe(503);
    expect(await record(payload.idempotencyKey)).toBeUndefined();
  });

  it('serialises concurrent identical submissions into one intent and one issue', async () => {
    const payload = body();
    const ip = uniqueIp();
    const responses = await Promise.all([post(payload, { ip }), post(payload, { ip }), post(payload, { ip })]);
    const refs = await Promise.all(responses.map(async (r: Response) => ((await r.json()) as { reference: string }).reference));
    expect(new Set(refs).size).toBe(1);
    expect(mocks.siteverifyCalls).toBe(1);
    expect(mocks.createCalls).toBe(1);
  });

  it('validates origin, method, media type, size and fields', async () => {
    expect((await post(body(), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(body(), { origin: null })).status).toBe(403);
    expect((await post(body(), { contentType: 'text/plain' })).status).toBe(415);
    expect((await post(body({ text: 'x'.repeat(MAX_BODY_BYTES) }))).status).toBe(413);
    expect((await post(body({ text: 'short' }))).status).toBe(400);
    expect((await post(body({ email: 'not-an-email' }))).status).toBe(400);
    expect((await post(body({ entryId: 'Bad ID' }))).status).toBe(400);
    expect((await post(body({ extra: 1 }))).status).toBe(400);
    expect((await post(body({ captcha: '' }))).status).toBe(400);
    expect((await post(null, { raw: '{oops' })).status).toBe(400);
    expect(mocks.siteverifyCalls).toBe(0);
  });

  it('rate-limits per client before any verification or delivery', async () => {
    const ip = uniqueIp();
    // The limiter counts in real 60 s windows; a burst crossing a window boundary admits up to twice the limit.
    const LIMIT = 5;
    let accepted = 0;
    let limited: Response | undefined;
    while (!limited && accepted <= 2 * LIMIT) {
      const res = await post(body(), { ip });
      if (res.status === 429) limited = res;
      else {
        expect(res.status).toBe(200);
        accepted++;
      }
    }
    expect(accepted).toBeGreaterThanOrEqual(LIMIT);
    expect(limited?.headers.get('Retry-After')).toBe('60');
    expect(mocks.createCalls).toBe(accepted);
  });
});

describe('uncertain delivery', () => {
  it('reconciles a timed-out creation through the paginated issue list without a second POST', async () => {
    mocks.addForeignIssues(3, { pull_request: {} });
    mocks.createBehaviour = ['timeout-after-create'];
    mocks.addForeignIssues(2);
    const payload = body();
    const res = await post(payload);
    expect(res.status).toBe(202);
    expect(await res.json()).toMatchObject({ status: 'pending', message: 'Request received; delivery confirmation pending.' });
    expect((await record(payload.idempotencyKey))!.state).toBe('outcome-unknown');

    expect(await fireAlarm(payload.idempotencyKey, setNow)).toBe(true);
    const stored = (await record(payload.idempotencyKey))!;
    expect(stored).toMatchObject({ state: 'delivered', issue: { number: 6 } });
    expect(mocks.listCalls).toBeGreaterThan(1);
    expect(mocks.createCalls).toBe(1);
    const retry = await post(payload);
    expect(retry.status).toBe(200);
  });

  it('never re-creates after an ambiguous error; alerts once when reconciliation is exhausted', async () => {
    mocks.createBehaviour = ['error-500'];
    const payload = body();
    expect((await post(payload)).status).toBe(202);
    for (let i = 0; i < RECONCILE_DELAYS_MS.length; i++) await fireAlarm(payload.idempotencyKey, setNow);
    const stored = (await record(payload.idempotencyKey))!;
    expect(stored.state).toBe('outcome-unknown');
    expect(stored.reconcile.attempts).toBe(RECONCILE_DELAYS_MS.length);
    expect(mocks.createCalls).toBe(1);
    expect(alerts.filter((a) => a.reason === 'unresolved-delivery')).toHaveLength(1);
    expect(JSON.stringify(alerts)).not.toContain(payload.text);
  });

  it('treats a crash during delivery as outcome unknown, not as permission to resend', async () => {
    const payload = body();
    await post(payload);
    await runInDurableObject(intent(payload.idempotencyKey), async (_i, state) => {
      const r = (await state.storage.get<IntentRecord>('record'))!;
      r.state = 'delivery-in-progress';
      delete r.issue;
      r.reconcile.nextAt = clock + RECONCILE_DELAYS_MS[0]!;
      await state.storage.put('record', r);
      await state.storage.setAlarm(r.reconcile.nextAt);
    });
    mocks.issues = [];
    await fireAlarm(payload.idempotencyKey, setNow);
    const stored = (await record(payload.idempotencyKey))!;
    expect(stored.state).toBe('outcome-unknown');
    expect(mocks.createCalls).toBe(1);
  });

  it('retries a definite rejection, which cannot have created an issue', async () => {
    mocks.createBehaviour = ['reject-422'];
    const payload = body();
    expect((await post(payload)).status).toBe(202);
    expect((await record(payload.idempotencyKey))!.state).toBe('delivery-failed');
    expect(await alarmAt(payload.idempotencyKey)).toBe(clock + DELIVERY_RETRY_DELAYS_MS[0]!);
    await fireAlarm(payload.idempotencyKey, setNow);
    expect((await record(payload.idempotencyKey))!.state).toBe('delivered');
    expect(mocks.createCalls).toBe(2);
  });
});

describe('retention', () => {
  it('warns seven days before an unresolved request expires and purges it at 30 days', async () => {
    mocks.createBehaviour = ['error-500'];
    const payload = body();
    const accepted = clock;
    await post(payload);
    const reference = (await record(payload.idempotencyKey))!.reference;
    await fireUntil(payload.idempotencyKey, setNow, (r) => r === undefined);
    expect(alerts.map((a) => a.reason)).toEqual(['unresolved-delivery', 'approaching-expiry']);
    expect(alerts.every((a) => a.reference === reference)).toBe(true);
    expect(clock).toBe(accepted + RETENTION_MS);
    expect(await queue().get(reference)).toBeNull();
  });

  it('purges delivered requests and their private email at the deadline; retries do not extend it', async () => {
    const payload = body();
    const accepted = clock;
    await post(payload);
    clock += 10 * 24 * 3600_000;
    await post(payload);
    expect(await alarmAt(payload.idempotencyKey)).toBe(accepted + RETENTION_MS);
    await fireAlarm(payload.idempotencyKey, setNow);
    expect(await record(payload.idempotencyKey)).toBeUndefined();
    // After expiry the same key is a new submission that needs a fresh proof.
    expect((await post({ ...payload })).status).toBe(400);
  });

  it('marks alert delivery failures in the queue after bounded retries', async () => {
    setAlertSender(async () => {
      throw new Error('email binding unavailable');
    });
    mocks.createBehaviour = ['reject-422', 'reject-422', 'reject-422', 'reject-422'];
    const payload = body();
    await post(payload);
    const stored = (await fireUntil(payload.idempotencyKey, setNow, (r) => r?.alerts['unresolved-delivery']?.status === 'failed'))!;
    expect(stored.alerts['unresolved-delivery']).toMatchObject({ status: 'failed', attempts: 4 });
    expect(await queue().get(stored.reference)).toMatchObject({ alertFailed: true });
    expect(mocks.createCalls).toBe(4);
  });
});
