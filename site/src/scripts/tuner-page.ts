import { exerciseFiltersEnabled, readDiscovery } from '../../../lib/model/discovery.ts';
import { readSquat, squatVariations, type SquatOption } from '../lib/squat-family.ts';
import type { Selections } from '../../../lib/model/composition.ts';
import { SPLIT_SQUAT, splitStance, splitStances } from '../lib/split-stance.ts';
import { bindFilterSidebar } from './filter-sidebar.ts';
import { bindExerciseTuner } from './exercise-tuner.ts';

export function initExerciseTuners() {
  const roots = [...document.querySelectorAll<HTMLElement>('[data-exercise-tuner]')];
  if (!roots.length) return;
  const sidebar = document.querySelector<HTMLElement>('[data-filter-sidebar]')!;
  const apply = document.querySelector<HTMLInputElement>('[data-apply-exercise-filters]')!;
  const selector = document.querySelector<HTMLElement>('[data-squat-controls]');
  const control = bindFilterSidebar(sidebar, () => current.render());
  const panels = new Map(roots.map(root => [root.dataset.exerciseTuner!, bindExerciseTuner(root, control, apply)]));
  let current = panels.values().next().value!;
  const chosen = new Map<string, SquatOption>();

  panels.get(SPLIT_SQUAT)?.root.addEventListener('configurationchange', event => {
    const selections = (event as CustomEvent<Selections>).detail;
    const stance = splitStance(selections['rear-foot']);
    for (const button of selector!.querySelectorAll<HTMLButtonElement>('[data-form]')) {
      button.setAttribute('aria-pressed', String(button.dataset.form === stance));
    }
  });

  function show(option: SquatOption) {
    chosen.set(option.legs, option);
    current = panels.get(option.id)!;
    for (const [id, panel] of panels) panel.root.hidden = id !== option.id;
    for (const info of document.querySelectorAll<HTMLElement>('[data-squat-info]')) info.hidden = info.dataset.squatInfo !== option.id;
    for (const group of selector!.querySelectorAll<HTMLElement>('[data-leg-options]')) group.hidden = group.dataset.legOptions !== option.legs;
    for (const button of selector!.querySelectorAll<HTMLButtonElement>('button')) {
      const pressed = button.dataset.legs === option.legs || button.dataset.form === option.form;
      button.setAttribute('aria-pressed', String(pressed));
    }
  }

  function restore() {
    const query = new URLSearchParams(location.search);
    const preset = document.querySelector<HTMLElement>('[data-initial-preset]')?.dataset.initialPreset;
    if (preset && !query.has('form') && !query.has('load-device')) {
      for (const [key, value] of new URLSearchParams(preset)) query.set(key, value);
    }
    if (selector) show(readSquat(query, selector.dataset.squatControls));
    apply.checked = exerciseFiltersEnabled(query);
    control.set(readDiscovery(query, control.customIds));
    current.restore(query);
  }

  selector?.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const { legs, form } = button.dataset;
    const stance = splitStances.find(item => item === form);
    const next = legs ? chosen.get(legs) ?? squatVariations.find(item => item.legs === legs)
      : squatVariations.find(item => item.form === (stance ? 'split' : form));
    if (!next) return;
    show(next);
    control.set({ ...control.read(), q: '' });
    current.activate(stance);
  });
  apply.addEventListener('change', () => current.render());
  window.addEventListener('popstate', restore);
  document.addEventListener('namechange', () => current.render(false));
  restore();
}
