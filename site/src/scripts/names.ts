import { NAME_PREFERENCE_KEY } from '../../../lib/config.ts';

type Mode = 'local' | 'en';

function current(): Mode {
  return document.documentElement.dataset.names === 'en' ? 'en' : 'local';
}

function apply(mode: Mode) {
  const root = document.documentElement;
  if (mode === 'en') root.dataset.names = 'en';
  else delete root.dataset.names;
  const title = root.dataset[mode === 'en' ? 'titleEn' : 'titleLocal'];
  if (title) document.title = title;
  for (const button of document.querySelectorAll<HTMLButtonElement>('.name-switch button')) {
    button.setAttribute('aria-pressed', String(button.dataset.names === mode));
  }
  document.dispatchEvent(new CustomEvent('namechange', { detail: mode }));
}

export function initNameSwitch() {
  apply(current());
  for (const button of document.querySelectorAll<HTMLButtonElement>('.name-switch button')) {
    button.addEventListener('click', () => {
      const mode = button.dataset.names === 'en' ? 'en' : 'local';
      try {
        if (mode === 'en') localStorage.setItem(NAME_PREFERENCE_KEY, 'en');
        else localStorage.removeItem(NAME_PREFERENCE_KEY);
      } catch {
        // Storage can be unavailable (private mode); the switch still applies to this page.
      }
      apply(mode);
    });
  }
}

export function nameMode(): Mode {
  return current();
}
