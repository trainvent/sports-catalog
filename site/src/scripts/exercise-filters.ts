import { DISCOVERY_GROUPS, emptyDiscovery, exerciseFiltersEnabled, facetsMatch, readDiscovery, scopedDiscovery, writeDiscovery, writeExerciseFilters, type DiscoveryFacets } from '../../../lib/model/discovery.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';

export function initLegacyExerciseFilters() {
  const root = document.querySelector<HTMLElement>('[data-exercise-workspace]');
  if (!root || root.querySelector('[data-exercise-tuner]')) return;
  const sidebar = root.querySelector<HTMLElement>('[data-filter-sidebar]')!;
  const control = bindFilterSidebar(sidebar, (updated) => { state = updated; render(); });
  let state = readDiscovery(new URLSearchParams(location.search), control.customIds);
  const applyControl = root.querySelector<HTMLInputElement>('[data-apply-exercise-filters]')!;
  let applyFilters = exerciseFiltersEnabled(new URLSearchParams(location.search));
  applyControl.checked = applyFilters;
  applyControl.addEventListener('change', () => { applyFilters = applyControl.checked; render(); });
  const words = (value: string | undefined) => value ? value.split(' ') : [];
  const cards = [...root.querySelectorAll<HTMLAnchorElement>('[data-configuration-card]')].map((element) => ({
    element,
    text: prepareSearch(element.dataset.search ?? ''),
    facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, key === 'muscle' ? [...words(element.dataset.primary), ...words(element.dataset.secondary)] : words(element.dataset[key])])) as DiscoveryFacets,
  }));
  const render = () => {
    let visible = 0;
    const effective = applyFilters ? scopedDiscovery(state, control.scope!) : emptyDiscovery();
    const terms = searchTokens(effective.q);
    control.setAvailable({
      facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, [...new Set(cards.filter((card) =>
        facetsMatch(card.facets, { ...effective.facets, [key]: [] }) && matchesSearch(card.text, terms),
      ).flatMap((card) => card.facets[key] ?? []))]])),
      composition: {},
    });
    for (const card of cards) {
      const show = facetsMatch(card.facets, effective.facets) && matchesSearch(card.text, terms) && !Object.values(effective.composition).some(Boolean);
      card.element.hidden = !show;
      if (show) visible++;
    }
    const empty = root.querySelector<HTMLElement>('[data-legacy-empty]');
    if (empty) empty.hidden = visible > 0;
    const query = writeExerciseFilters(writeDiscovery(new URLSearchParams(location.search), state), applyFilters).toString();
    history.replaceState(null, '', query ? `${location.pathname}?${query}${location.hash}` : `${location.pathname}${location.hash}`);
    updateDiscoveryLinks(state, applyFilters);
  };
  control.set(state);
  window.addEventListener('popstate', () => {
    const query = new URLSearchParams(location.search);
    state = readDiscovery(query, control.customIds);
    applyFilters = exerciseFiltersEnabled(query);
    applyControl.checked = applyFilters;
    control.set(state);render();
  });
  render();
}
