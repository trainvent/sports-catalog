import { emptyDiscovery, exerciseFiltersEnabled, readDiscovery, scopedDiscovery, writeDiscovery, writeExerciseFilters } from '../../../lib/model/discovery.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';
import { bindPlanningSeconds } from './planning-seconds.ts';
import { availableExerciseDiscovery, matchesExerciseDiscovery, type ExerciseDiscovery } from '../lib/discovery-results.ts';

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
  const discovery = JSON.parse(root.querySelector('[data-legacy-discovery]')!.textContent!) as Extract<ExerciseDiscovery, { candidates: unknown }>;
  const cards = [...root.querySelectorAll<HTMLAnchorElement>('[data-configuration-card]')].map((element) => ({ element, model: { candidates: discovery.candidates.filter((candidate) => candidate.variantId === element.dataset.configurationCard) } }));
  const writeTiming = bindPlanningSeconds(root, () => render());
  const render = () => {
    let visible = 0;
    const effective = applyFilters ? scopedDiscovery(state, control.scope!) : emptyDiscovery();
    control.setAvailable(availableExerciseDiscovery(discovery, effective));
    for (const card of cards) {
      const show = matchesExerciseDiscovery(card.model, effective);
      card.element.hidden = !show;
      if (show) visible++;
    }
    const empty = root.querySelector<HTMLElement>('[data-legacy-empty]');
    if (empty) empty.hidden = visible > 0;
    const params = writeExerciseFilters(writeDiscovery(new URLSearchParams(location.search), state), applyFilters);
    writeTiming(params);
    const query = params.toString();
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
