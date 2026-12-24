import {
  API_BASE,
  API_VERSION,
  MAX_STATIC_ASSET_BYTES,
} from "../config.ts";
import type { WorkbookCatalog } from "../audit/workbook-coverage.ts";
import type { SportsMapping } from "../model/types.ts";
type Messages = { invalidSnapshot: string; fetchFailed: string };
type Get = (path: string) => Promise<Response>;
type Entry = { path: string; bytes: number; sha256: string };
async function verified(entry: Entry, get: Get, messages: Messages) {
  if (
    !(entry.bytes > 0 && entry.bytes <= MAX_STATIC_ASSET_BYTES) ||
    !entry.path.startsWith(API_BASE + "/") ||
    !/^\/[a-zA-Z0-9/._-]+$/.test(entry.path) ||
    !/^[a-f0-9]{64}$/.test(entry.sha256)
  )
    throw new Error(messages.invalidSnapshot);
  const response = await get(entry.path);
  if (!response.ok) throw new Error(messages.fetchFailed);
  if (Number(response.headers.get("content-length")) > entry.bytes)
    throw new Error(messages.invalidSnapshot);
  const reader = response.body?.getReader();
  if (!reader) throw new Error(messages.fetchFailed);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > entry.bytes) throw new Error(messages.invalidSnapshot);
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  const digest = [
    ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (size !== entry.bytes || digest !== entry.sha256)
    throw new Error(messages.invalidSnapshot);
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function readWorkbookCatalog(
  get: Get, messages: Messages, release?: string, includeMapping = true,
): Promise<{ catalog: WorkbookCatalog; mapping?: SportsMapping }> {
  if (release !== undefined && !/^\d+\.\d+\.\d+$/.test(release))
    throw new Error(messages.invalidSnapshot);
  const current = await get(`${API_BASE}/manifest.json`);
  if (!current.ok) throw new Error(messages.fetchFailed);
  const manifest = (await current.json()) as {
    release: string;
    schemaVersion: string;
    files: Entry[];
  };
  release ??= manifest.release;
  if (!/^\d+\.\d+\.\d+$/.test(release) || !Array.isArray(manifest.files))
    throw new Error(messages.invalidSnapshot);
  let catalog: WorkbookCatalog, mapping: SportsMapping | undefined;
  if (manifest.release === release) {
    const entry = manifest.files.find(
        (e) => e.path === `${API_BASE}/catalog.json`,
      ),
      map = manifest.files.find(
        (e) => e.path === `${API_BASE}/workbook-mappings.json`,
      );
    if (!entry) throw new Error(messages.invalidSnapshot);
    catalog = await verified(entry, get, messages);
    if (map && includeMapping) {
      const result = await verified(map, get, messages);
      if (
        result.release !== release ||
        result.schemaVersion !== manifest.schemaVersion
      )
        throw new Error(messages.invalidSnapshot);
      mapping = result.mapping;
    }
  } else {
    const base = `${API_BASE}/releases/${release}`,
      response = await get(`${base}/manifest.json`);
    if (!response.ok) throw new Error(messages.fetchFailed);
    const snapshot = (await response.json()) as {
      release: string;
      catalog: Entry;
    };
    if (
      snapshot.release !== release ||
      snapshot.catalog.path !== `${base}/catalog.json`
    )
      throw new Error(messages.invalidSnapshot);
    catalog = await verified(snapshot.catalog, get, messages);
  }
  if (
    catalog.apiVersion !== API_VERSION || catalog.release !== release ||
    (manifest.release === release && catalog.schemaVersion !== manifest.schemaVersion) ||
    !Array.isArray(catalog.exercises) ||
    !Array.isArray(catalog.variants) ||
    !Array.isArray(catalog.setups) ||
    !catalog.sportsAssumptions
  )
    throw new Error(messages.invalidSnapshot);
  return { catalog, ...(mapping ? { mapping } : {}) };
}
