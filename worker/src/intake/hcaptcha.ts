import type { Env } from '../env.ts';
import { HCAPTCHA_TIMEOUT_MS } from './limits.ts';

export type CaptchaResult = 'valid' | 'invalid' | 'unavailable';

/**
 * Server-side siteverify with the expected sitekey. hCaptcha itself enforces
 * single use; the returned hostname is not used as authentication.
 */
export async function verifyCaptcha(env: Env, response: string, remoteIp: string | null): Promise<CaptchaResult> {
  if (!env.HCAPTCHA_SECRET || !env.HCAPTCHA_SITEKEY) return 'unavailable';
  const form = new URLSearchParams({ secret: env.HCAPTCHA_SECRET, response, sitekey: env.HCAPTCHA_SITEKEY });
  if (remoteIp) form.set('remoteip', remoteIp);
  let res: Response;
  try {
    res = await fetch(env.HCAPTCHA_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(HCAPTCHA_TIMEOUT_MS),
    });
  } catch {
    return 'unavailable';
  }
  if (!res.ok) return 'unavailable';
  const body = (await res.json().catch(() => null)) as { success?: unknown } | null;
  return body?.success === true ? 'valid' : 'invalid';
}
