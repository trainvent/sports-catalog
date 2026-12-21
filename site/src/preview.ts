import { readFile } from 'node:fs/promises';
import type { MiddlewareHandler } from 'astro';
import { API_BASE, CACHE_NONE, DEFAULT_LOCALE } from '../../lib/config.ts';
import { prepareApi } from '../../lib/export/assemble.ts';
import { siteData } from './lib/catalog.ts';

const start = process.env.npm_lifecycle_event === 'prototype:map' ? '/en/map/' : `/${DEFAULT_LOCALE}/`;
let api: ReturnType<typeof prepareApi> | undefined;

export const onRequest: MiddlewareHandler = async ({ url, redirect, request }, next) => {
  if (url.pathname === '/') return redirect(start);
  if (!url.pathname.startsWith(`${API_BASE}/`)) return next();
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });

  api ??= siteData().then(({ catalog }) => prepareApi(catalog));
  const { files, snapshots } = await api;
  const path = url.pathname.slice(API_BASE.length + 1);
  const snapshot = snapshots.get(path);
  const body = snapshot ? await readFile(snapshot, 'utf8') : files.get(path);
  if (body === undefined) return new Response(null, { status: 404 });
  return new Response(request.method === 'HEAD' ? null : body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': CACHE_NONE },
  });
};
