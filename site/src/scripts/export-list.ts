import { DATA_RELEASE } from '../../../lib/config.ts';
import { EXPORT_LIST_EVENT, EXPORT_LIST_KEY, EXPORT_LIST_UI, exportListRequest, readExportList } from '../lib/export-list.ts';
import { WORKBOOK_TRANSFER_KEY } from '../lib/workbook-ui.ts';

export function initExportList() {
  const locale = document.documentElement.lang === 'de' ? 'de' : 'en';
  const ui = (key: keyof typeof EXPORT_LIST_UI) => EXPORT_LIST_UI[key][locale];
  const page = document.querySelector<HTMLElement>('[data-export-list-page]');
  const status = page?.querySelector<HTMLElement>('[data-list-status]');
  const showError = () => { if (status) { status.textContent = ui('storage'); status.hidden = false; } };
  const render = () => {
    try {
      const list = readExportList(sessionStorage, DATA_RELEASE);
      for (const link of document.querySelectorAll<HTMLElement>('[data-export-list-link]')) link.textContent = `${ui('title')} (${list.entries.length})`;
      if (!page) return;
      const rows = page.querySelector<HTMLElement>('[data-list-entries]')!;
      rows.replaceChildren(...list.entries.map(entry => {
        const row = document.createElement('li');
        const content = document.createElement('div');
        const link = document.createElement('a');
        const href = new URL(entry.href, location.origin);
        link.href = href.origin === location.origin ? href.pathname + href.search : `/${locale}/`;
        link.textContent = entry.name;
        content.append(link);
        if (entry.detail) { const detail = document.createElement('p'); detail.className = 'hint'; detail.textContent = entry.detail; content.append(detail); }
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'button secondary'; remove.textContent = ui('remove'); remove.setAttribute('aria-label', `${ui('remove')}: ${entry.name}`);
        remove.addEventListener('click', () => {
          try {
            const current = readExportList(sessionStorage, DATA_RELEASE);
            sessionStorage.setItem(EXPORT_LIST_KEY, JSON.stringify({ ...current, entries: current.entries.filter(candidate => candidate.id !== entry.id) }));
            document.dispatchEvent(new Event(EXPORT_LIST_EVENT));
          } catch { showError(); }
        });
        row.append(content, remove);
        return row;
      }));
      page.querySelector<HTMLElement>('[data-list-empty]')!.hidden = list.entries.length > 0;
      page.querySelector<HTMLButtonElement>('[data-list-export]')!.disabled = list.entries.length === 0;
    } catch { showError(); }
  };
  page?.querySelector('[data-list-export]')?.addEventListener('click', () => {
    try {
      const list = readExportList(sessionStorage, DATA_RELEASE);
      if (!list.entries.length) return;
      sessionStorage.setItem(WORKBOOK_TRANSFER_KEY, JSON.stringify(exportListRequest(list, locale)));
      location.assign(page.dataset.exportHref!);
    } catch { showError(); }
  });
  document.addEventListener(EXPORT_LIST_EVENT, render);
  window.addEventListener('pageshow', render);
  render();
}
