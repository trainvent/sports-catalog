import { testEnv as env, worker } from './test-env.ts';
import { importJWK, SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAccessKeyCache } from '../src/admin/access.ts';
import { resetClock, setClock } from '../src/intake/clock.ts';
import { resetGithubTokenCache } from '../src/intake/github.ts';
import { setAlertSender } from '../src/intake/notify.ts';
import { installMocks, type MockServices } from './mocks.ts';
import { body, post, record } from './helpers.ts';

let mocks: MockServices;

async function assertion(claims: Record<string, unknown> = {}, audience = env.ACCESS_AUD): Promise<string> {
  const key = await importJWK(JSON.parse(env.TEST_ACCESS_PRIVATE_JWK), 'RS256');
  return new SignJWT({ email: 'maintainer@example.org', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setIssuer(`https://${env.ACCESS_TEAM_DOMAIN}`)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

async function admin(path: string, init: { method?: string; jwt?: string | null; host?: string; origin?: string; json?: unknown } = {}) {
  const headers = new Headers();
  const jwt = init.jwt === undefined ? await assertion() : init.jwt;
  if (jwt) headers.set('Cf-Access-Jwt-Assertion', jwt);
  if (init.json !== undefined) headers.set('Content-Type', 'application/json');
  headers.set('Origin', init.origin ?? 'https://trnvnt.com');
  return worker.fetch(
    new Request(`https://${init.host ?? 'trnvnt.com'}/api/admin${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.json === undefined ? undefined : JSON.stringify(init.json),
    }),
  );
}

beforeEach(() => {
  mocks = installMocks();
  setClock(() => Date.UTC(2027, 1, 1));
  setAlertSender(async () => undefined);
  resetGithubTokenCache();
  resetAccessKeyCache();
});
afterEach(() => {
  vi.unstubAllGlobals();
  resetClock();
  setAlertSender(undefined);
});

describe('admin authentication', () => {
  it('rejects missing, forged, wrong-audience and non-allowlisted assertions', async () => {
    expect((await admin('/requests', { jwt: null })).status).toBe(401);
    expect((await admin('/requests', { jwt: 'not-a-jwt' })).status).toBe(401);
    expect((await admin('/requests', { jwt: await assertion({}, 'other-app') })).status).toBe(401);
    expect((await admin('/requests', { jwt: await assertion({ email: 'intruder@example.org' }) })).status).toBe(403);
    const unsigned = `${btoa(JSON.stringify({ alg: 'none' }))}.${btoa(JSON.stringify({ email: 'maintainer@example.org' }))}.`;
    expect((await admin('/requests', { jwt: unsigned })).status).toBe(401);
  });

  it('refuses alternate hostnames even with a valid assertion', async () => {
    for (const host of ['sports-catalog.example.workers.dev', 'abc123-sports-catalog.example.workers.dev', 'www.trnvnt.com']) {
      expect((await admin('/requests', { host })).status).toBe(404);
    }
  });

  it('does not trust an unverified email header', async () => {
    const res = await worker.fetch(
      new Request('https://trnvnt.com/api/admin/requests', { headers: { 'Cf-Access-Authenticated-User-Email': 'maintainer@example.org' } }),
    );
    expect(res.status).toBe(401);
  });

  it('serves the queue page and list to an allowlisted maintainer', async () => {
    const page = await admin('/');
    expect(page.status).toBe(200);
    expect(page.headers.get('Cache-Control')).toBe('no-store');
    expect(await page.text()).toContain('Request queue');
    expect((await admin('/requests')).status).toBe(200);
  });
});

describe('admin resolution', () => {
  it('attaches only an issue that carries the marker, with state checks and an audit trail', async () => {
    mocks.createBehaviour = ['error-500'];
    const payload = body();
    const { reference } = (await (await post(payload)).json()) as { reference: string };
    // The ambiguous POST did not record an issue; the maintainer finds the real one manually.
    mocks.addForeignIssues(1);
    const details = (await (await admin(`/requests/${reference}`)).json()) as { submission: { email: string }; state: string };
    expect(details.submission.email).toBe('someone@example.org');
    expect(details.state).toBe('outcome-unknown');

    const wrong = await admin(`/requests/${reference}/attach`, { method: 'POST', json: { expectedState: 'outcome-unknown', issueNumber: 1 } });
    expect(await wrong.json()).toMatchObject({ ok: false, error: 'marker-not-on-issue' });
    const stale = await admin(`/requests/${reference}/cancel`, { method: 'POST', json: { expectedState: 'delivery-failed' } });
    expect(stale.status).toBe(409);
    const csrf = await admin(`/requests/${reference}/cancel`, { method: 'POST', origin: 'https://evil.example', json: { expectedState: 'outcome-unknown' } });
    expect(csrf.status).toBe(403);

    mocks.issues.push({ ...mocks.issues[0]!, number: 2, body: `copied by hand\n<!-- sports-catalog-request:${reference} -->` });
    const ok = await admin(`/requests/${reference}/attach`, { method: 'POST', json: { expectedState: 'outcome-unknown', issueNumber: 2 } });
    expect(await ok.json()).toEqual({ ok: true, state: 'delivered' });
    const stored = (await record(payload.idempotencyKey))!;
    expect(stored.audit).toEqual([expect.objectContaining({ actor: 'maintainer@example.org', action: 'attach', from: 'outcome-unknown', to: 'delivered' })]);
    expect(JSON.stringify(stored.audit)).not.toContain(payload.text);
    expect(mocks.createCalls).toBe(1);
  });

  it('requeues explicitly after investigation and creates exactly one new issue', async () => {
    mocks.createBehaviour = ['error-500'];
    const payload = body();
    const { reference } = (await (await post(payload)).json()) as { reference: string };
    const res = await admin(`/requests/${reference}/requeue`, { method: 'POST', json: { expectedState: 'outcome-unknown' } });
    expect(await res.json()).toEqual({ ok: true, state: 'delivered' });
    expect(mocks.createCalls).toBe(2);
  });

  it('cancels an unresolved intent', async () => {
    mocks.createBehaviour = ['reject-422'];
    const { reference } = (await (await post(body())).json()) as { reference: string };
    const res = await admin(`/requests/${reference}/cancel`, { method: 'POST', json: { expectedState: 'delivery-failed' } });
    expect(await res.json()).toEqual({ ok: true, state: 'cancelled' });
  });
});
