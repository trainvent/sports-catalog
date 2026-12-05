import { DISCOVERY_GROUPS, facetsMatch, readDiscovery, writeDiscovery, type DiscoveryFacets } from '../../../lib/model/discovery.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';

export function initLegacyExerciseFilters() {
  const root = document.querySelector<HTMLElement>('[data-exercise-workspace]');
  if (!root || root.querySelector('[data-exercise-tuner]')) return;
  const sidebar = root.querySelector<HTMLElement>('[data-filter-sidebar]')!;
  const control = bindFilterSidebar(sidebar, (updated) => { state = updated; render(); });
  let state = readDiscovery(new URLSearchParams(location.search), control.customIds);
  const words = (value: string | undefined) => value ? value.split(' ') : [];
  const cards = [...root.querySelectorAll<HTMLAnchorElement>('[data-configuration-card]')].map((element) => ({
    element,
    text: prepareSearch(element.dataset.search ?? ''),
    facets: Object.fromEntries(DISCOVERY_GROUPS.map((key) => [key, key === 'muscle' ? [...words(element.dataset.primary), ...words(element.dataset.secondary)] : words(element.dataset[key])])) as DiscoveryFacets,
  }));
  const render = () => {
    let visible = 0;
    const terms = searchTokens(state.q);
    for (const card of cards) {
      const show = facetsMatch(card.facets, state.facets) && matchesSearch(card.text, terms) && !Object.values(state.composition).some(Boolean);
      card.element.hidden = !show;
      if (show) visible++;
    }
    const empty = root.querySelector<HTMLElement>('[data-legacy-empty]');
    if (empty) empty.hidden = visible > 0;
    const query = writeDiscovery(new URLSearchParams(location.search), state).toString();
    history.replaceState(null, '', query ? `${location.pathname}?${query}${location.hash}` : `${location.pathname}${location.hash}`);
    updateDiscoveryLinks(state);
  };
  control.set(state);
  window.addEventListener('popstate', () => { state = readDiscovery(new URLSearchParams(location.search), control.customIds);control.set(state);render(); });
  render();
}
