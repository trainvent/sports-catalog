import { emptyDiscovery, readDiscovery, writeDiscovery, type DiscoveryState } from '../../../lib/model/discovery.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';
import { matchingSquats, SQUAT, squatQuery, squatSummary } from '../lib/squat-family.ts';
import type { Locale } from '../lib/i18n.ts';
import { nameMode } from './names.ts';
import { availableExerciseDiscovery, matchingPresetQuery, matchesExerciseDiscovery, mergeDiscoveryScopes, type ExerciseDiscovery } from '../lib/discovery-results.ts';

const words = (value: string | null | undefined) => value ? value.split(' ') : [];

function secondaryOnly(card: HTMLElement, state: DiscoveryState): string[] {
  const selected = state.facets.muscle ?? [];
  if (words(card.dataset.primary).some((region) => selected.includes(region))) return [];
  return words(card.dataset.secondary).filter((region) => selected.includes(region));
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
  const discovery = JSON.parse(root.querySelector('[data-browse-discovery]')!.textContent!) as Record<string, ExerciseDiscovery>;

  function chip(label: string, remove: () => void) {
    const button = document.createElement('button');
    button.type = 'button';button.className = 'chip';button.textContent = `${label} ×`;
    button.setAttribute('aria-label', root.dataset.removeTemplate!.replace('{name}', label));
    button.addEventListener('click', () => { remove();control.set(state);render(); });
    return button;
  }

  function render({ keepLimit = false } = {}) {
    if (!keepLimit) limit = pageSize;
    control.setAvailable(mergeDiscoveryScopes(Object.values(discovery).map((model) => availableExerciseDiscovery(model, state))));
    let visible = 0;
    const matches = matchingSquats(discovery, state);
    const family = list.querySelector<HTMLElement>('[data-squat-matches]')!;
    family.textContent = squatSummary(matches, document.documentElement.lang as Locale);
    const target = matches[0];
    if (target) {
      const link = family.closest('a')!;
      link.dataset.configuration = squatQuery(target.id, matchingPresetQuery(discovery[target.id]!, state));
    }
    const secondary = new Map(ordered.map((card) => [card, state.facets.muscle?.length ? secondaryOnly(card, state) : []]));
    const ranked = ordered.slice().sort((a, b) => Number(secondary.get(a)!.length > 0) - Number(secondary.get(b)!.length > 0));
    list.append(...ranked);
    for (const card of ranked) {
      const id = card.dataset.exercise!;
      if (id !== SQUAT && 'composition' in discovery[id]!) {
        card.querySelector('a')!.dataset.configuration = matchingPresetQuery(discovery[id]!, state);
      }
      const show = id === SQUAT ? matches.length > 0 : matchesExerciseDiscovery(discovery[id]!, state);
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
