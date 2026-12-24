import { NAME_PREFERENCE_KEY } from '../../../lib/config.ts';

type Mode = 'local' | 'en';

export function nameMode(): Mode {
  return document.documentElement.dataset.names === 'en' ? 'en' : 'local';
}

function apply(mode: Mode) {
  const root = document.documentElement;
  if (mode === 'en') root.dataset.names = 'en';
  else delete root.dataset.names;
  const title = root.dataset[mode === 'en' ? 'titleEn' : 'titleLocal'];
  if (title) document.title = title;
  document.dispatchEvent(new CustomEvent('namechange', { detail: mode }));
}

export function initNameSwitch() {
  const toggle = document.querySelector<HTMLInputElement>('[data-english-names]');
  if (!toggle) return;
  toggle.checked = nameMode() === 'en';
  toggle.addEventListener('change', () => {
    const mode = toggle.checked ? 'en' : 'local';
    try {
      if (mode === 'en') localStorage.setItem(NAME_PREFERENCE_KEY, 'en');
      else localStorage.removeItem(NAME_PREFERENCE_KEY);
    } catch {
      // Storage can be unavailable (private mode); the switch still applies to this page.
    }
    apply(mode);
  });
}
