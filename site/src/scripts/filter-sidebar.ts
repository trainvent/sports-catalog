import { DISCOVERY_GROUPS, emptyDiscovery, writeDiscovery, type DiscoveryState } from '../../../lib/model/discovery.ts';

export function updateDiscoveryLinks(state: DiscoveryState) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-discovery-link], .brand, .site-header nav a')) {
    const url = new URL(link.href);
    if (!link.hasAttribute('data-discovery-link') && !/^\/(en|de)\/$/.test(url.pathname)) continue;
    url.search = writeDiscovery(new URLSearchParams(), state).toString();
    link.href = url.href;
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
    const url = new URL(link.href);
    url.search = location.search;
    link.href = url.href;
  }
}

export function bindFilterSidebar(sidebar: HTMLElement, onChange: (state: DiscoveryState) => void) {
  const search = sidebar.querySelector<HTMLInputElement>('.search input')!;
  const longGroups = [...sidebar.querySelectorAll('details')].filter((details) => details.querySelector('fieldset.long'));
  const customIds = [...sidebar.querySelectorAll<HTMLElement>('[data-sidebar-composition]')].map((group) => group.dataset.sidebarComposition!);
  const read = (): DiscoveryState => ({
    q: search.value.trim(),
    facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, [...sidebar.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${key}"]:checked`)].map((input) => input.value)])),
    composition: Object.fromEntries(customIds.map((id) => [id, sidebar.querySelector<HTMLInputElement>(`input[type="radio"][name="${id}"]:checked`)?.value || null])),
  });
  const updateOptions = (details: Element) => {
    const fieldset = details.querySelector<HTMLElement>('fieldset.long')!;
    const term = details.querySelector<HTMLInputElement>('.option-search')!.value.trim().toLowerCase();
    const expanded = fieldset.dataset.expanded === 'true';
    for (const label of fieldset.querySelectorAll<HTMLElement>('label')) {
      const checked = label.querySelector('input')!.checked;
      const visible = term ? label.dataset.text!.includes(term) : expanded || checked || label.dataset.common === 'true';
      label.toggleAttribute('data-hidden', !visible);
    }
    const toggle = details.querySelector<HTMLButtonElement>('.show-all')!;
    toggle.hidden = term !== '';
    toggle.textContent = expanded ? toggle.dataset.fewer! : toggle.dataset.all!;
  };
  const refresh = () => {
    for (const details of longGroups) updateOptions(details);
    const selected = read();
    for (const region of sidebar.querySelectorAll<SVGGElement>('.region')) region.dataset.state = selected.facets.muscle?.includes(region.dataset.region!) ? 'selected' : '';
    sidebar.querySelector<HTMLElement>('[data-sidebar-clear]')!.hidden = !selected.q && !Object.values(selected.facets).some((values) => values?.length) && !Object.values(selected.composition).some(Boolean);
  };
  const set = (state: DiscoveryState) => {
    search.value = state.q;
    for (const input of sidebar.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) input.checked = (state.facets[input.name as keyof typeof state.facets] ?? []).includes(input.value);
    for (const input of sidebar.querySelectorAll<HTMLInputElement>('input[type="radio"]')) input.checked = input.value === (state.composition[input.name] ?? '');
    for (const details of sidebar.querySelectorAll<HTMLDetailsElement>('details')) if (details.querySelector('input:checked:not([value=""])')) details.open = true;
    refresh();
  };
  const change = () => { refresh(); onChange(read()); };
  for (const details of longGroups) {
    details.querySelector('.option-search')!.addEventListener('input', () => updateOptions(details));
    details.querySelector('.show-all')!.addEventListener('click', () => {
      const fieldset = details.querySelector<HTMLElement>('fieldset.long')!;
      fieldset.dataset.expanded = String(fieldset.dataset.expanded !== 'true');
      updateOptions(details);
    });
  }
  sidebar.addEventListener('change', (event) => {
    const input = event.target;
    if (input instanceof HTMLInputElement && ['checkbox', 'radio'].includes(input.type)) change();
  });
  search.addEventListener('input', change);
  for (const region of sidebar.querySelectorAll<SVGGElement>('.region')) region.addEventListener('click', () => {
    const input = [...sidebar.querySelectorAll<HTMLInputElement>('input[name="muscle"]')].find((input) => input.value === region.dataset.region)!;
    input.checked = !input.checked;
    change();
  });
  const toggle = sidebar.querySelector<HTMLButtonElement>('.filters-toggle')!;
  toggle.addEventListener('click', () => {
    const collapsed = sidebar.dataset.collapsed === 'true';
    sidebar.dataset.collapsed = String(!collapsed);
    toggle.setAttribute('aria-expanded', String(collapsed));
  });
  sidebar.querySelector('[data-sidebar-clear]')!.addEventListener('click', () => { set(emptyDiscovery()); onChange(read()); });
  return { set, read, customIds };
}
