import { API_BASE, CACHE_CURRENT, CACHE_IMMUTABLE, DEFAULT_LOCALE } from '../../lib/config.ts';

const API_COMMON_HEADERS = [
  'Access-Control-Allow-Origin: *',
  'Access-Control-Expose-Headers: ETag, Content-Length',
  'X-Content-Type-Options: nosniff',
];

/**
 * Rules use single-segment placeholders so the moving and immutable cache
 * policies never match the same path: overlapping _headers rules would join
 * both Cache-Control values.
 */
export function headersFile(): string {
  const rule = (pattern: string, cache: string) =>
    [pattern, ...[...API_COMMON_HEADERS, `Cache-Control: ${cache}`].map((h) => `  ${h}`)].join('\n');
  return [
    rule(`${API_BASE}/:file`, CACHE_CURRENT),
    rule(`${API_BASE}/exercises/:file`, CACHE_CURRENT),
    rule(`${API_BASE}/positions/:file`, CACHE_CURRENT),
    rule(`${API_BASE}/releases/:release/:file`, CACHE_IMMUTABLE),
    '',
  ].join('\n');
}

export function redirectsFile(): string {
  return `/ /${DEFAULT_LOCALE}/ 308\n`;
}
