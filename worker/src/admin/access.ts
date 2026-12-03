import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { Env } from '../env.ts';

export type AccessResult = { ok: true; email: string } | { ok: false; status: 401 | 403 | 404; reason: string };

const keySets = new Map<string, JWTVerifyGetKey>();

function keySet(teamDomain: string): JWTVerifyGetKey {
  let set = keySets.get(teamDomain);
  if (!set) {
    set = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`));
    keySets.set(teamDomain, set);
  }
  return set;
}

export function resetAccessKeyCache(): void {
  keySets.clear();
}

/**
 * Cloudflare Access sits in front of /api/admin/* on the production host. The
 * Worker still verifies the signed assertion and the maintainer allowlist on
 * every request, and refuses every other hostname (workers.dev, previews,
 * alternate domains), where Access may not apply.
 */
export async function authenticateMaintainer(request: Request, env: Env): Promise<AccessResult> {
  const host = new URL(request.url).hostname;
  if (!env.ADMIN_HOST || host !== env.ADMIN_HOST) return { ok: false, status: 404, reason: 'host' };
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAILS) return { ok: false, status: 403, reason: 'not-configured' };
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return { ok: false, status: 401, reason: 'missing-assertion' };
  let email: unknown;
  try {
    const { payload } = await jwtVerify(token, keySet(env.ACCESS_TEAM_DOMAIN), {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUD,
      algorithms: ['RS256'],
    });
    email = payload.email;
  } catch {
    return { ok: false, status: 401, reason: 'invalid-assertion' };
  }
  const allowed = env.ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (typeof email !== 'string' || !allowed.includes(email.toLowerCase())) return { ok: false, status: 403, reason: 'not-allowlisted' };
  return { ok: true, email: email.toLowerCase() };
}
