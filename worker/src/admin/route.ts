import { ADMIN_PATH } from '../../../lib/config.ts';
import type { Env } from '../env.ts';
import { json, jsonError } from '../http.ts';
import type { AdminAction, IntentState } from '../intake/request-intent.ts';
import { authenticateMaintainer } from './access.ts';
import { ADMIN_PAGE } from './page.ts';

const ACTIONS: AdminAction[] = ['reconcile', 'attach', 'cancel', 'requeue'];
const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

function queue(env: Env) {
  return env.QUEUE.get(env.QUEUE.idFromName('index'));
}

export async function handleAdmin(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateMaintainer(request, env);
  if (!auth.ok) {
    if (auth.status === 404) return jsonError(404, 'not_found', 'Not found.');
    return jsonError(auth.status, auth.status === 401 ? 'unauthorized' : 'forbidden', 'Maintainer access required.', NO_STORE);
  }
  const { pathname } = new URL(request.url);
  const rest = pathname.slice(ADMIN_PATH.length).replace(/^\/+/, '');
  const parts = rest.split('/').filter(Boolean);

  if (parts.length === 0) {
    if (request.method !== 'GET') return jsonError(405, 'method_not_allowed', 'Use GET.', { Allow: 'GET' });
    return new Response(ADMIN_PAGE, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'", ...NO_STORE },
    });
  }
  if (parts[0] !== 'requests') return jsonError(404, 'not_found', 'Not found.', NO_STORE);

  if (parts.length === 1) {
    if (request.method !== 'GET') return jsonError(405, 'method_not_allowed', 'Use GET.', { Allow: 'GET' });
    return json({ requests: await queue(env).list() }, 200, NO_STORE);
  }
  const reference = parts[1]!;
  const entry = await queue(env).get(reference);
  if (!entry) return jsonError(404, 'not_found', 'Unknown or expired request.', NO_STORE);
  const stub = env.REQUESTS.get(env.REQUESTS.idFromString(entry.objectId));

  if (parts.length === 2) {
    if (request.method !== 'GET') return jsonError(405, 'method_not_allowed', 'Use GET.', { Allow: 'GET' });
    const details = await stub.details();
    if (!details) return jsonError(404, 'not_found', 'Unknown or expired request.', NO_STORE);
    return json(details, 200, NO_STORE);
  }
  const action = parts[2] as AdminAction;
  if (parts.length !== 3 || !ACTIONS.includes(action)) return jsonError(404, 'not_found', 'Not found.', NO_STORE);
  if (request.method !== 'POST') return jsonError(405, 'method_not_allowed', 'Use POST.', { Allow: 'POST' });
  if (request.headers.get('Origin') !== `https://${env.ADMIN_HOST}`) return jsonError(403, 'forbidden', 'Cross-site request refused.', NO_STORE);
  const body = (await request.json().catch(() => null)) as { expectedState?: IntentState; issueNumber?: number } | null;
  if (!body?.expectedState) return jsonError(400, 'bad_request', 'expectedState is required.', NO_STORE);
  const issueNumber = Number.isInteger(body.issueNumber) ? body.issueNumber : undefined;
  const result = await stub.admin(action, auth.email, body.expectedState, issueNumber);
  return json(result, result.ok ? 200 : 409, NO_STORE);
}
