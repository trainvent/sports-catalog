import {
  API_BASE,
  DATA_RELEASE,
  MAX_STATIC_ASSET_BYTES,
} from "../../../lib/config.ts";
import type { WorkbookCatalog } from "../../../lib/audit/workbook-coverage.ts";
import type { SportsMapping } from "../../../lib/model/types.ts";
import { WORKBOOK_UI } from "./workbook-ui.ts";
type Entry = { path: string; bytes: number; sha256: string };
async function verified(entry: Entry) {
  if (
    !(entry.bytes > 0 && entry.bytes <= MAX_STATIC_ASSET_BYTES) ||
    !entry.path.startsWith(API_BASE + "/") ||
    !/^\/[a-zA-Z0-9/._-]+$/.test(entry.path) ||
    !/^[a-f0-9]{64}$/.test(entry.sha256)
  )
    throw new Error(WORKBOOK_UI.invalidSnapshot);
  const response = await fetch(entry.path, { credentials: "omit" });
  if (!response.ok) throw new Error(WORKBOOK_UI.fetchFailed);
  if (Number(response.headers.get("content-length")) > entry.bytes)
    throw new Error(WORKBOOK_UI.invalidSnapshot);
  const reader = response.body?.getReader();
  if (!reader) throw new Error(WORKBOOK_UI.fetchFailed);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > entry.bytes) throw new Error(WORKBOOK_UI.invalidSnapshot);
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
    throw new Error(WORKBOOK_UI.invalidSnapshot);
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function loadWorkbookCatalog(
  release = DATA_RELEASE,
): Promise<{ catalog: WorkbookCatalog; mapping?: SportsMapping }> {
  if (!/^\d+\.\d+\.\d+$/.test(release))
    throw new Error(WORKBOOK_UI.invalidSnapshot);
  const current = await fetch(`${API_BASE}/manifest.json`, {
    credentials: "omit",
  });
  if (!current.ok) throw new Error(WORKBOOK_UI.fetchFailed);
  const manifest = (await current.json()) as {
    release: string;
    schemaVersion: string;
    files: Entry[];
  };
  let catalog: WorkbookCatalog, mapping: SportsMapping | undefined;
  if (manifest.release === release) {
    const entry = manifest.files.find(
        (e) => e.path === `${API_BASE}/catalog.json`,
      ),
      map = manifest.files.find(
        (e) => e.path === `${API_BASE}/workbook-mappings.json`,
      );
    if (!entry) throw new Error(WORKBOOK_UI.invalidSnapshot);
    catalog = await verified(entry);
    if (map) {
      const result = await verified(map);
      if (
        result.release !== release ||
        result.schemaVersion !== manifest.schemaVersion
      )
        throw new Error(WORKBOOK_UI.invalidSnapshot);
      mapping = result.mapping;
    }
  } else {
    const base = `${API_BASE}/releases/${release}`,
      response = await fetch(`${base}/manifest.json`, { credentials: "omit" });
    if (!response.ok) throw new Error(WORKBOOK_UI.fetchFailed);
    const snapshot = (await response.json()) as {
      release: string;
      catalog: Entry;
    };
    if (
      snapshot.release !== release ||
      snapshot.catalog.path !== `${base}/catalog.json`
    )
      throw new Error(WORKBOOK_UI.invalidSnapshot);
    catalog = await verified(snapshot.catalog);
  }
  if (
    catalog.release !== release ||
    !Array.isArray(catalog.exercises) ||
    !Array.isArray(catalog.variants) ||
    !Array.isArray(catalog.setups) ||
    !catalog.sportsAssumptions
  )
    throw new Error(WORKBOOK_UI.invalidSnapshot);
  return { catalog, ...(mapping ? { mapping } : {}) };
}
