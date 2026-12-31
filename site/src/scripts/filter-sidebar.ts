import { DISCOVERY_GROUPS, emptyDiscovery, writeDiscovery, writeExerciseFilters, type DiscoveryScope, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { otherLocalePath, type Locale } from '../lib/i18n.ts';
import { exerciseFilterScope } from '../lib/filter-options.ts';

export function updateDiscoveryLinks(state: DiscoveryState, applyFilters?: boolean) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-discovery-link], .brand, .site-header nav a')) {
    const url = new URL(link.href);
    if (!link.hasAttribute('data-discovery-link') && !/^\/(en|de)\/$/.test(url.pathname)) continue;
    const query = writeDiscovery(new URLSearchParams(link.dataset.configuration), state);
    url.search = (applyFilters !== undefined && /^\/(en|de)\/exercises\//.test(url.pathname) ? writeExerciseFilters(query, applyFilters) : query).toString();
    link.href = url.href;
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
    const url = new URL(link.href);
    url.pathname = otherLocalePath(location.pathname, link.hreflang as Locale);
    url.search = location.search;
    link.href = url.href;
  }
}

export function bindFilterSidebar(sidebar: HTMLElement, onChange: (state: DiscoveryState) => void) {
  const search = document.querySelector<HTMLInputElement>('#q')!;
  const longGroups = [...sidebar.querySelectorAll('details')].filter((details) => details.querySelector('fieldset.long'));
  const metadata = JSON.parse(sidebar.querySelector('[data-sidebar-data]')!.textContent!) as { customIds: string[]; scope?: DiscoveryScope };
  const { customIds, scope } = metadata;
  let saved = emptyDiscovery();
  const read = (): DiscoveryState => {
    const next = structuredClone(saved);
    next.q = search.value.trim();
    for (const key of DISCOVERY_GROUPS) {
      const inputs = [...sidebar.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${key}"]`)];
      const represented = new Set(inputs.map((input) => input.value));
      next.facets[key] = [...(saved.facets[key] ?? []).filter((value) => !represented.has(value)), ...inputs.filter((input) => input.checked).map((input) => input.value)];
    }
    for (const id of customIds) if (sidebar.querySelector(`input[type="radio"][name="${id}"]`)) next.composition[id] = sidebar.querySelector<HTMLInputElement>(`input[type="radio"][name="${id}"]:checked`)?.value || null;
    return next;
  };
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
    const available = [...fieldset.querySelectorAll<HTMLLabelElement>('label')].filter((label) => !label.hidden);
    toggle.hidden = term !== '' || !available.some((label) => label.dataset.common !== 'true' && !label.querySelector('input')!.checked);
    toggle.textContent = expanded ? toggle.dataset.fewer! : toggle.dataset.allTemplate!.replace('{count}', String(available.length));
  };
  const refresh = () => {
    for (const details of longGroups) updateOptions(details);
    const selected = read();
    for (const region of sidebar.querySelectorAll<SVGGElement>('.region')) region.dataset.state = selected.facets.muscle?.includes(region.dataset.region!) ? 'selected' : '';
    sidebar.querySelector<HTMLElement>('[data-sidebar-clear]')!.hidden = !selected.q && !Object.values(selected.facets).some((values) => values?.length) && !Object.values(selected.composition).some(Boolean);
  };
  const set = (state: DiscoveryState) => {
    saved = structuredClone(state);
    search.value = state.q;
    for (const input of sidebar.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) input.checked = (state.facets[input.name as keyof typeof state.facets] ?? []).includes(input.value);
    for (const input of sidebar.querySelectorAll<HTMLInputElement>('input[type="radio"]')) input.checked = input.value === (state.composition[input.name] ?? '');
    for (const details of sidebar.querySelectorAll<HTMLDetailsElement>('details')) if (details.querySelector('input:checked:not([value=""])')) details.open = true;
    refresh();
  };
  const change = () => { saved = read(); refresh(); onChange(read()); };
  const setAvailable = (available: DiscoveryScope) => {
    if (scope) available = exerciseFilterScope(available);
    for (const input of sidebar.querySelectorAll<HTMLInputElement>('input[type="checkbox"], input[type="radio"]')) {
      const values = input.type === 'checkbox' ? available.facets[input.name as keyof typeof available.facets] : available.composition[input.name];
      input.closest('label')!.hidden = input.value !== '' && !values?.includes(input.value);
    }
    for (const region of sidebar.querySelectorAll<SVGGElement>('.region')) region.setAttribute('aria-disabled', String(!available.facets.muscle?.includes(region.dataset.region!)));
    for (const details of longGroups) updateOptions(details);
    for (const details of sidebar.querySelectorAll<HTMLDetailsElement>('details')) {
      const inputs = [...details.querySelectorAll<HTMLInputElement>('input[type="checkbox"], input[type="radio"]')];
      const choices = inputs.filter((input) => input.value !== '' && !input.closest('label')!.hidden);
      details.hidden = inputs.length > 0 && choices.length < (scope ? 2 : 1);
    }
  };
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
    if (region.getAttribute('aria-disabled') === 'true') return;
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
  return { set, read, setAvailable, customIds, scope };
}
