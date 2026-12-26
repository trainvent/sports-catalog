import { DATA_RELEASE } from '../../../lib/config.ts';
import { exportListRequest, readExportList } from '../lib/export-list.ts';
import { loadWorkbookCatalog } from '../lib/workbook-catalog.ts';
import { initWorkbookCompletion } from './workbook-completion-page.ts';
import type { WorkbookCatalog } from '../../../lib/audit/workbook-coverage.ts';
import { WORKBOOK_LIMITS, validateWorkbookRequest, type WorkbookIssue } from '../../../lib/workbook/request.ts';
import { prepareWorkbook, type WorkbookPreparation } from '../../../lib/workbook/prepare.ts';
import { generateWorkbook, WORKBOOK_MIME } from '../../../lib/workbook/generate.ts';
import { EXPORT_UI } from '../lib/workbook-ui.ts';

async function loadSnapshot(release:string){return (await loadWorkbookCatalog(release)).catalog;}

export function initLibraryPage() {
  const page = document.querySelector<HTMLElement>('[data-library-page]');
  if (!page) return;
  const root = page;
  const locale = root.lang === 'de' ? 'de' : 'en';
  const WORKBOOK_UI = EXPORT_UI[locale];
  const list = root.querySelector<HTMLElement>('[data-export-list-page]')!;
  const reviewList = root.querySelector<HTMLButtonElement>('[data-list-export]')!;
  const back = root.querySelector<HTMLButtonElement>('[data-list-back]')!;
  const selection = root.querySelector<HTMLInputElement>('[data-export-request]')!;
  initWorkbookCompletion(root);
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
  const setSelection = (value: string) => {
    if (selection.value === value) return;
    selection.value = value;
    selection.dispatchEvent(new Event('input'));
  };
  const invalidate = () => {
    revision++;
    preparation = null;
    setSelection('');
    download.disabled = true;
    review.hidden = true;
    list.hidden = false;
    importer.hidden = false;
    validate.disabled = false;
    message('');
  };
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

  async function check(text = input.value, fromList = false) {
    invalidate();
    const current = revision;
    if (!text.trim()) { message(WORKBOOK_UI.emptyRequest); return; }
    if (new TextEncoder().encode(text).byteLength > WORKBOOK_LIMITS.requestBytes) { message(WORKBOOK_UI.tooLarge); return; }
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { message(WORKBOOK_UI.invalidJson); return; }
    const parsed = validateWorkbookRequest(raw);
    list.hidden = true;
    importer.hidden = fromList;
    review.hidden = false;
    if (!root.querySelector<HTMLElement>('[data-library]')!.hidden) review.querySelector('h2')!.focus();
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
      if (result.ok) {
        setSelection(text);
        importer.open = false;
      }
    } catch (error) {
      if (current === revision) message(error instanceof Error ? error.message : WORKBOOK_UI.fetchFailed);
    } finally {
      if (current === revision) validate.disabled = false;
    }
  }

  reviewList.addEventListener('click', () => {
    try {
      const current = readExportList(sessionStorage, DATA_RELEASE);
      if (current.entries.length) void check(JSON.stringify(exportListRequest(current, locale)), true);
    } catch { message(WORKBOOK_UI.storageFailed); }
  });
  back.addEventListener('click', () => {
    invalidate();
    (reviewList.hidden ? list.querySelector('a')! : reviewList).focus();
  });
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
}
