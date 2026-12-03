import { ADMIN_PATH, API_BASE, REQUESTS_PATH } from '../../lib/config.ts';
import type { Env } from './env.ts';
import { handleAdmin } from './admin/route.ts';
import { handleRequests } from './intake/route.ts';
import { jsonError, readApiFallback, withoutBodyForHead } from './http.ts';

export { RequestIntent } from './intake/request-intent.ts';
export { RequestQueue } from './intake/request-queue.ts';

const NOT_FOUND_PAGE = '/404';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = await route(request, env);
    if (env.ROUTING_PROBE !== '1') return response;
    const probed = new Response(response.body, response);
    probed.headers.set('X-Worker-Invoked', '1');
    return probed;
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === REQUESTS_PATH) return handleRequests(request, env);
  if (pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`)) return handleAdmin(request, env);
  if (pathname === API_BASE || pathname.startsWith(`${API_BASE}/`)) {
    return readApiFallback(request);
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return jsonError(404, 'not_found', 'No API resource exists at this path.');
  }
  return pageNotFound(request, env);
}

async function pageNotFound(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const page = await env.ASSETS.fetch(new URL(NOT_FOUND_PAGE, request.url));
  return withoutBodyForHead(
    request,
    new Response(page.body, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    }),
  );
}
