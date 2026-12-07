import { API_BASE, MAX_STATIC_ASSET_BYTES } from '../../../lib/config.ts';
import type { WorkbookCatalog } from '../../../lib/audit/workbook-coverage.ts';
import { WORKBOOK_LIMITS, validateWorkbookRequest, type WorkbookIssue } from '../../../lib/workbook/request.ts';
import { prepareWorkbook, type WorkbookPreparation } from '../../../lib/workbook/prepare.ts';
import { generateWorkbook, WORKBOOK_MIME } from '../../../lib/workbook/generate.ts';
import { WORKBOOK_TRANSFER_KEY, WORKBOOK_UI } from '../lib/workbook-ui.ts';

class SnapshotError extends Error {}

async function loadSnapshot(release: string): Promise<WorkbookCatalog> {
  const base = `${API_BASE}/releases/${release}`;
  const manifestResponse = await fetch(`${base}/manifest.json`, { credentials: 'omit' });
  if (!manifestResponse.ok) throw new SnapshotError(WORKBOOK_UI.fetchFailed);
  const manifest = await manifestResponse.json() as { release: string; schemaVersion: string; catalog: { path: string; bytes: number; sha256: string } };
  if (manifest.release !== release || manifest.catalog?.path !== `${base}/catalog.json` || !(manifest.catalog.bytes > 0 && manifest.catalog.bytes <= MAX_STATIC_ASSET_BYTES)) throw new SnapshotError(WORKBOOK_UI.invalidSnapshot);
  const response = await fetch(`${base}/catalog.json`, { credentials: 'omit' });
  if (!response.ok) throw new SnapshotError(WORKBOOK_UI.fetchFailed);
  const bytes = await response.arrayBuffer();
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (bytes.byteLength !== manifest.catalog.bytes || digest !== manifest.catalog.sha256) throw new SnapshotError(WORKBOOK_UI.invalidSnapshot);
  const snapshot = JSON.parse(new TextDecoder().decode(bytes)) as WorkbookCatalog;
  if (snapshot.release !== release || snapshot.schemaVersion !== manifest.schemaVersion || !Array.isArray(snapshot.exercises) || !Array.isArray(snapshot.variants) || !Array.isArray(snapshot.setups) || !snapshot.sportsAssumptions) throw new SnapshotError(WORKBOOK_UI.invalidSnapshot);
  return snapshot;
}

export function initLibraryPage() {
  const page = document.querySelector<HTMLElement>('[data-library-page]');
  if (!page) return;
  const root = page;
  const input = root.querySelector<HTMLTextAreaElement>('[data-export-input]')!;
  const file = root.querySelector<HTMLInputElement>('[data-export-file]')!;
  const validate = root.querySelector<HTMLButtonElement>('[data-export-validate]')!;
  const download = root.querySelector<HTMLButtonElement>('[data-export-download]')!;
  const status = root.querySelector<HTMLElement>('[data-export-status]')!;
  const review = root.querySelector<HTMLElement>('[data-export-review]')!;
  const importer = root.querySelector<HTMLDetailsElement>('[data-export-import]')!;
  const snapshots = new Map<string, Promise<WorkbookCatalog>>();
  let preparation: WorkbookPreparation | null = null;
  let revision = 0;

  const message = (text: string) => { status.textContent = text; status.hidden = !text; };
  const invalidate = () => { revision++; preparation = null; download.disabled = true; review.hidden = true; message(''); };
  const showIssues = (issues: WorkbookIssue[]) => {
    for (const [severity, regionSelector, listSelector] of [
      ['error', '[data-export-errors]', '[data-export-error-list]'],
      ['warning', '[data-export-warnings]', '[data-export-warning-list]'],
    ] as const) {
      const entries = issues.filter((issue) => issue.severity === severity);
      const list = root.querySelector<HTMLElement>(listSelector)!;
      list.replaceChildren(...entries.map((issue) => { const item = document.createElement('li'); item.textContent = `${issue.message} (${issue.location})`; return item; }));
      root.querySelector<HTMLElement>(regionSelector)!.hidden = entries.length === 0;
    }
  };
  const clearRows = () => root.querySelector('[data-export-rows]')!.replaceChildren();

  async function check() {
    invalidate();
    const current = revision;
    const text = input.value;
    if (!text.trim()) { message(WORKBOOK_UI.emptyRequest); return; }
    if (new TextEncoder().encode(text).byteLength > WORKBOOK_LIMITS.requestBytes) { message(WORKBOOK_UI.tooLarge); return; }
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { message(WORKBOOK_UI.invalidJson); return; }
    const parsed = validateWorkbookRequest(raw);
    review.hidden = false;
    clearRows();
    root.querySelector('[data-export-summary]')!.textContent = '';
    showIssues(parsed.issues);
    if (!parsed.request) return;
    const request = parsed.request;
    message(WORKBOOK_UI.reviewing);
    validate.disabled = true;
    try {
      let snapshot = snapshots.get(request.catalogRelease);
      if (!snapshot) {
        snapshot = loadSnapshot(request.catalogRelease);
        snapshots.set(request.catalogRelease, snapshot);
        snapshot.catch(() => snapshots.delete(request.catalogRelease));
      }
      const catalog = await snapshot;
      if (current !== revision) return;
      const result = prepareWorkbook(catalog, request);
      preparation = result.ok ? result : null;
      showIssues(result.issues);
      const rows = result.exercises.map((exercise) => {
        const row = document.createElement('tr');
        for (const value of [exercise.name, exercise.setupName]) { const cell = document.createElement('td'); cell.textContent = value; row.append(cell); }
        return row;
      });
      root.querySelector('[data-export-rows]')!.replaceChildren(...rows);
      root.querySelector('[data-export-summary]')!.textContent = (rows.length === 1 ? WORKBOOK_UI.summaryOne : WORKBOOK_UI.summary).replace('{count}', String(rows.length)).replace('{release}', request.catalogRelease);
      download.disabled = !result.ok;
      message('');
      if (result.ok) importer.open = false;
    } catch (error) {
      if (current === revision) message(error instanceof SnapshotError ? error.message : WORKBOOK_UI.fetchFailed);
    } finally {
      validate.disabled = false;
    }
  }

  input.addEventListener('input', invalidate);
  validate.addEventListener('click', () => void check());
  file.addEventListener('change', async () => {
    invalidate();
    const selected = file.files?.[0];
    if (!selected) return;
    if (selected.size > WORKBOOK_LIMITS.requestBytes) { message(WORKBOOK_UI.tooLarge); return; }
    const current = revision;
    try {
      const text = await selected.text();
      if (current !== revision) return;
      input.value = text;
      await check();
    } catch { message(WORKBOOK_UI.invalidJson); }
  });
  download.addEventListener('click', () => {
    if (!preparation?.ok) return;
    try {
      const bytes = generateWorkbook(preparation);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes).buffer], { type: WORKBOOK_MIME }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `sports-catalog-library-${preparation.versions.catalogRelease}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch { message(WORKBOOK_UI.generationFailed); }
  });
  try {
    const transferred = sessionStorage.getItem(WORKBOOK_TRANSFER_KEY);
    sessionStorage.removeItem(WORKBOOK_TRANSFER_KEY);
    if (transferred) { input.value = transferred; void check(); }
  } catch { message(WORKBOOK_UI.storageFailed); }
}
