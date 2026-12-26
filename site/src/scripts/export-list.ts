import { DATA_RELEASE } from '../../../lib/config.ts';
import { EXPORT_LIST_EVENT, EXPORT_LIST_KEY, EXPORT_LIST_UI, readExportList } from '../lib/export-list.ts';

export function initExportList() {
  const locale = document.documentElement.lang === 'de' ? 'de' : 'en';
  const ui = (key: keyof typeof EXPORT_LIST_UI) => EXPORT_LIST_UI[key][locale];
  const page = document.querySelector<HTMLElement>('[data-export-list-page]');
  const status = page?.querySelector<HTMLElement>('[data-list-status]');
  const showError = () => { if (status) { status.textContent = ui('storage'); status.hidden = false; } };
  const render = () => {
    try {
      const list = readExportList(sessionStorage, DATA_RELEASE);
      const count = list.entries.length;
      for (const badge of document.querySelectorAll<HTMLElement>('[data-export-count]')) {
        badge.hidden = count === 0;
        badge.textContent = String(count);
        if (badge instanceof HTMLAnchorElement) badge.setAttribute('aria-label', `${ui('title')} (${count})`);
      }
      if (!page) return;
      const rows = page.querySelector<HTMLElement>('[data-list-entries]')!;
      rows.hidden = count === 0;
      page.querySelector<HTMLElement>('[data-list-hint]')!.hidden = count === 0;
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
      page.querySelector<HTMLElement>('[data-list-empty]')!.hidden = count > 0;
      page.querySelector<HTMLButtonElement>('[data-list-export]')!.hidden = count === 0;
    } catch { showError(); }
  };
  document.addEventListener(EXPORT_LIST_EVENT, render);
  window.addEventListener('pageshow', render);
  render();
}
