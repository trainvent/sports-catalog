import { EXPORT_UI } from '../lib/workbook-ui.ts';

export function initExportNavigation() {
  const page = document.querySelector<HTMLElement>('[data-library-page]');
  if (!page) return;
  const get = (selector: string) => page.querySelector<HTMLElement>(selector)!;
  const copy = EXPORT_UI[page.lang === 'de' ? 'de' : 'en'];
  const step = page.querySelector<HTMLInputElement>('[data-plan-step]')!;
  const request = page.querySelector<HTMLInputElement>('[data-export-request]')!;
  const update = () => {
    const hash = location.hash || '#library';
    const library = hash === '#library';
    get('[data-training]').hidden = library;
    get('[data-library]').hidden = !library;
    for (const link of page.querySelectorAll<HTMLElement>('[data-mode]')) {
      link.setAttribute('aria-current', String(link.dataset.mode === (library ? 'library' : 'training')));
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) link.hash = hash;
    if (library) return;
    page.querySelector<HTMLAnchorElement>('[data-mode=training]')!.hash = hash === '#diary' ? hash : '#plan';
    const refresh = hash === '#refresh';
    const next = refresh ? 'refresh' : hash === '#diary' ? 'plan' : 'start';
    for (const link of page.querySelectorAll<HTMLAnchorElement>('.steps a')) {
      link.setAttribute('aria-current', link.hash === hash ? 'step' : 'false');
    }
    get('[data-starter]').hidden = next !== 'start';
    get('[data-refresh]').hidden = !refresh;
    get('.refresh').hidden = refresh;
    get('[data-included]').hidden = !refresh || !request.value.trim();
    get('[data-complete-run]').textContent = refresh ? copy.refresh : next === 'plan' ? copy.diaryAction : copy.libraryAction;
    if (step.value !== next) {
      step.value = next;
      step.dispatchEvent(new Event('change'));
    }
  };
  request.addEventListener('input', update);
  window.addEventListener('hashchange', update);
  update();
}
