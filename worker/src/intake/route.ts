import type { Env } from '../env.ts';
import { jsonError, json } from '../http.ts';
import { MAX_BODY_BYTES, RATE_LIMIT_RETRY_AFTER_SECONDS } from './limits.ts';
import { contentHash, parseRequest } from './submission.ts';

const PENDING_MESSAGE = 'Request received; delivery confirmation pending.';
const RECEIVED_MESSAGE = 'Request received for private review.';

function allowedOrigin(env: Env, origin: string | null): boolean {
  if (!origin) return false;
  return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
}

export async function handleRequests(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError(405, 'method_not_allowed', 'Submit proposals with POST.', { Allow: 'POST' });
  }
  if (!allowedOrigin(env, request.headers.get('Origin'))) {
    return jsonError(403, 'forbidden', 'Submit proposals from the catalogue site.');
  }
  if (!(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json')) {
    return jsonError(415, 'unsupported_media_type', 'Send JSON.');
  }
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) return jsonError(413, 'payload_too_large', 'The request is too large.');
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY_BYTES) return jsonError(413, 'payload_too_large', 'The request is too large.');

  const ip = request.headers.get('CF-Connecting-IP');
  const { success } = await env.REQUEST_LIMITER.limit({ key: ip ?? 'unknown' });
  if (!success) {
    return jsonError(429, 'rate_limited', 'Too many requests. Try again later; your draft is kept.', {
      'Retry-After': String(RATE_LIMIT_RETRY_AFTER_SECONDS),
    });
  }

  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return jsonError(400, 'bad_request', 'Invalid JSON.');
  }
  const parsed = parseRequest(input);
  if (!parsed.ok) return json({ error: { code: 'bad_request', message: parsed.message, field: parsed.field } }, 400);
  const { submission, captcha, idempotencyKey } = parsed.value;

  const stub = env.REQUESTS.get(env.REQUESTS.idFromName(idempotencyKey));
  const result = await stub.submit(submission, await contentHash(submission), captcha, ip);
  switch (result.kind) {
    case 'conflict':
      return jsonError(409, 'conflict', 'This request key was already used for different content. Start a new submission.');
    case 'captcha-invalid':
      return jsonError(400, 'captcha_failed', 'The CAPTCHA check failed or expired. Complete it again; your draft is kept.');
    case 'captcha-unavailable':
      return jsonError(503, 'captcha_unavailable', 'The CAPTCHA check is unavailable. Try again; your draft is kept.');
    case 'receipt': {
      const { receipt } = result;
      const pending = receipt.status === 'pending';
      return json({ ...receipt, message: pending ? PENDING_MESSAGE : RECEIVED_MESSAGE }, pending ? 202 : 200);
    }
  }
}
