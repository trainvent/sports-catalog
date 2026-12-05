import { DISCOVERY_GROUPS, emptyDiscovery, facetsMatch, readDiscovery, writeDiscovery, type DiscoveryFacets, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';
import { nameMode } from './names.ts';

const words = (value: string | null | undefined) => value ? value.split(' ') : [];
const searchable = new WeakMap<HTMLElement, string>();

function secondaryOnly(card: HTMLElement, state: DiscoveryState): string[] {
  const selected = state.facets.muscle ?? [];
  if (words(card.dataset.primary).some((region) => selected.includes(region))) return [];
  return words(card.dataset.secondary).filter((region) => selected.includes(region));
}

function matches(card: HTMLElement, state: DiscoveryState, terms: string[]): boolean {
  if (!searchable.has(card)) searchable.set(card, prepareSearch(card.dataset.search ?? ''));
  if (!matchesSearch(searchable.get(card)!, terms)) return false;
  const facets: DiscoveryFacets = Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, key === 'muscle' ? [...words(card.dataset.primary), ...words(card.dataset.secondary)] : words(card.dataset[key])]));
  return facetsMatch(facets, state.facets) && Object.entries(state.composition).every(([id, value]) => !value || words(card.getAttribute(`data-config-${id}`)).includes(value));
}

export function initBrowse() {
  const root = document.getElementById('browse')!;
  const list = document.getElementById('results')!;
  const cards = [...list.querySelectorAll<HTMLElement>(':scope > li')];
  let ordered = cards;
  const count = document.getElementById('result-count')!;
  const chips = document.getElementById('chips')!;
  const clear = document.getElementById('clear')!;
  const empty = document.getElementById('empty')!;
  const labels: Record<string, string> = JSON.parse(document.getElementById('filter-labels')!.textContent!);
  const more = document.getElementById('show-more')!;
  const pageSize = Number(root.dataset.pageSize);
  let limit = pageSize;
  const sidebar = root.querySelector<HTMLElement>('[data-filter-sidebar]')!;
  const control = bindFilterSidebar(sidebar, (updated) => { state = updated; render(); });
  let state = readDiscovery(new URLSearchParams(location.search), control.customIds, true);

  function chip(label: string, remove: () => void) {
    const button = document.createElement('button');
    button.type = 'button';button.className = 'chip';button.textContent = `${label} ×`;
    button.setAttribute('aria-label', root.dataset.removeTemplate!.replace('{name}', label));
    button.addEventListener('click', () => { remove();control.set(state);render(); });
    return button;
  }

  function render({ keepLimit = false } = {}) {
    if (!keepLimit) limit = pageSize;
    const terms = searchTokens(state.q);
    let visible = 0;
    const secondary = new Map(ordered.map((card) => [card, state.facets.muscle?.length ? secondaryOnly(card, state) : []]));
    const ranked = ordered.slice().sort((a, b) => Number(secondary.get(a)!.length > 0) - Number(secondary.get(b)!.length > 0));
    list.append(...ranked);
    for (const card of ranked) {
      const show = matches(card, state, terms);
      card.hidden = !show || visible >= limit;
      if (show) visible++;
      const note = card.querySelector<HTMLElement>('.match-note')!;
      const muscles = secondary.get(card)!;
      note.hidden = muscles.length === 0;
      note.textContent = muscles.length ? ` · ${root.dataset.secondaryTemplate!.replace('{muscles}', muscles.map((muscle) => labels[`region:${muscle}`] ?? muscle).join(', '))}` : '';
    }
    more.hidden = visible <= limit;
    more.textContent = root.dataset.moreTemplate!.replace('{count}', String(Math.min(visible - limit, pageSize)));
    count.textContent = visible === 1 ? root.dataset.countOne! : root.dataset.countTemplate!.replace('{count}', String(visible));
    empty.hidden = visible > 0;
    chips.replaceChildren(
      ...Object.entries(state.facets).flatMap(([key, values]) => (values ?? []).map((value) => chip(labels[`${key}:${value}`] ?? value, () => { state.facets[key as keyof typeof state.facets] = values!.filter((item) => item !== value); }))),
      ...Object.entries(state.composition).filter(([, value]) => value).map(([id, value]) => chip(labels[`config:${id}:${value}`] ?? value!, () => { state.composition[id] = null; })),
    );
    clear.hidden = chips.childElementCount === 0 && !state.q;
    const query = writeDiscovery(new URLSearchParams(location.search), state, true).toString();
    history.replaceState(null, '', query ? `${location.pathname}?${query}${location.hash}` : `${location.pathname}${location.hash}`);
    updateDiscoveryLinks(state);
  }
  more.addEventListener('click', () => { limit += pageSize;render({ keepLimit: true }); });
  clear.addEventListener('click', () => { state = emptyDiscovery();control.set(state);render(); });
  window.addEventListener('popstate', () => { state = readDiscovery(new URLSearchParams(location.search), control.customIds, true);control.set(state);render(); });
  const collator = new Intl.Collator(document.documentElement.lang);
  const sortBy = (mode: 'local' | 'en') => {
    const key = mode === 'en' ? 'sortEn' : 'sortLocal';
    ordered = cards.slice().sort((a, b) => Number(a.dataset.rank) - Number(b.dataset.rank) || collator.compare(a.dataset[key] ?? '', b.dataset[key] ?? ''));
    render({ keepLimit: true });
  };
  document.addEventListener('namechange', (event) => sortBy((event as CustomEvent<'local' | 'en'>).detail));
  control.set(state);
  if (nameMode() === 'en') sortBy('en');
  else render();
}
