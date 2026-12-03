import { CACHE_NONE } from '../../lib/config.ts';

export const READ_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, If-None-Match',
  'Access-Control-Max-Age': '86400',
};

const READ_ALLOW = 'GET, HEAD, OPTIONS';

export type ErrorCode =
  | 'not_found'
  | 'method_not_allowed'
  | 'bad_request'
  | 'payload_too_large'
  | 'unsupported_media_type'
  | 'forbidden'
  | 'unauthorized'
  | 'conflict'
  | 'captcha_failed'
  | 'captcha_unavailable'
  | 'rate_limited'
  | 'internal_error';

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_NONE,
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

export function jsonError(
  status: number,
  code: ErrorCode,
  message: string,
  headers: Record<string, string> = {},
): Response {
  return json({ error: { code, message } }, status, headers);
}

export function readApiFallback(request: Request): Response {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...READ_CORS_HEADERS, 'Cache-Control': CACHE_NONE, Allow: READ_ALLOW },
    });
  }
  if (request.method === 'GET' || request.method === 'HEAD') {
    return withoutBodyForHead(
      request,
      jsonError(404, 'not_found', 'No catalogue resource exists at this path.', READ_CORS_HEADERS),
    );
  }
  return jsonError(405, 'method_not_allowed', 'The catalogue API is read-only.', {
    ...READ_CORS_HEADERS,
    Allow: READ_ALLOW,
  });
}

export function withoutBodyForHead(request: Request, response: Response): Response {
  if (request.method !== 'HEAD') return response;
  return new Response(null, { status: response.status, headers: response.headers });
}
