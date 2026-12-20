import { configurationQuery, optionAvailable, presetSelections, readSelections, resolveConfiguration, type Selections } from '../../../lib/model/composition.ts';
import { configurationMatchesDiscovery, emptyDiscovery, exerciseFiltersEnabled, presetMatchesDiscovery, projectDiscoveryChoices, projectDiscoveryScope, readDiscovery, scopedDiscovery, writeDiscovery, writeExerciseFilters } from '../../../lib/model/discovery.ts';
import { bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import type { TunerPayload } from '../lib/tuner-data.ts';
import { TUNER_UI } from '../lib/tuner-ui.ts';
import { nameMode } from './names.ts';
import { presetLabel } from '../lib/tuner-presets.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { availableTunerOptions, selectedTunerOption, canDeselectTunerOption } from '../lib/tuner-controls.ts';

export function initExerciseTuners() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-exercise-tuner]')) init(root);
}

function init(root: HTMLElement) {
  const payload = JSON.parse(root.querySelector('[data-tuner-data]')!.textContent!) as TunerPayload;
  const { definition, locale } = payload;
  let selected = readSelections(definition, new URLSearchParams(location.search));
  const sidebar = document.querySelector<HTMLElement>('[data-filter-sidebar]')!;
  const control = bindFilterSidebar(sidebar, (updated) => { discovery = updated; render(); });
  let discovery = readDiscovery(new URLSearchParams(location.search), control.customIds);
  const applyControl = document.querySelector<HTMLInputElement>('[data-apply-exercise-filters]')!;
  let applyFilters = exerciseFiltersEnabled(new URLSearchParams(location.search));
  applyControl.checked = applyFilters;
  applyControl.addEventListener('change', () => { applyFilters = applyControl.checked; render(); });
  const picker = root.querySelector<HTMLDetailsElement>('[data-preset-picker]')!;
  const presetSearch = root.querySelector<HTMLInputElement>('[data-preset-search]')!;
  presetSearch.addEventListener('input', () => renderPresets());
  let projectionKey = '';
  let projection = new Map<string, Set<string>>();
  control.set(discovery);
  const fieldsets = new Map([...root.querySelectorAll<HTMLFieldSetElement>('[data-tuner]')].map((fieldset) => [fieldset.dataset.tuner!, fieldset]));
  const preview = document.querySelector<HTMLElement>('[data-tuner-preview]')!;
  const local = (value: LocalizedText) => ({ text: value[locale] ?? value.en, lang: value[locale] ? locale : 'en' });
  const name = (value: LocalizedText) => nameMode() === 'en' ? { text: value.en, lang: 'en' } : local(value);
  const text = (element: HTMLElement, value: LocalizedText) => { const result = local(value); element.textContent = result.text; element.lang = result.lang; };

  function render(writeUrl = true) {
    const configuration = resolveConfiguration(definition, selected);
    const effective = applyFilters ? scopedDiscovery(discovery, control.scope!) : emptyDiscovery();
    const nextKey = JSON.stringify(effective);
    if (projectionKey !== nextKey) {
      projection = projectDiscoveryChoices(payload.discovery, effective);
      control.setAvailable(projectDiscoveryScope(payload.discovery, effective));
      projectionKey = nextKey;
    }
    const active = new Set(configuration.activeTuners.map((tuner) => tuner.id));
    for (const tuner of definition.tuners) {
      const fieldset = fieldsets.get(tuner.id)!;
      fieldset.disabled = !active.has(tuner.id);
      fieldset.hidden = Boolean(tuner.when?.length) && !active.has(tuner.id);
      const problem = configuration.problems.find(problem => problem.tunerId === tuner.id);
      const error = fieldset.querySelector<HTMLElement>('[data-tuner-error]')!;
      error.hidden = !problem;
      fieldset.setAttribute('aria-invalid', String(Boolean(problem)));
      if (problem) {
        fieldset.setAttribute('aria-describedby', error.id);
        const message = problem.explanation ?? (problem.kind === 'missing' ? TUNER_UI.choose : problem.kind === 'invalid' ? TUNER_UI.invalid : TUNER_UI.incompatible);
        const localized = local(message);
        const description = error.querySelector<HTMLElement>('[data-tuner-error-text]')!;
        description.textContent = localized.text.replace('{name}', local(tuner.name).text);
        description.lang = localized.lang;
      } else fieldset.removeAttribute('aria-describedby');
      if (tuner.type !== 'choice') {
        const input = fieldset.querySelector('input')!;
        if (document.activeElement !== input) input.value = selected[tuner.id] === null ? '' : String(selected[tuner.id]);
        input.setAttribute('aria-invalid', String(configuration.problems.some((problem) => problem.tunerId === tuner.id)));
      } else {
        const options = availableTunerOptions(tuner, configuration.selections, projection);
        for (const button of fieldset.querySelectorAll<HTMLButtonElement>('[data-option]')) {
          const option = tuner.options.find((option) => option.id === button.dataset.option)!;
          const available = optionAvailable(option, configuration.selections);
          button.disabled = fieldset.disabled || (!canDeselectTunerOption(tuner, configuration.selections, option.id) && !options.some((available) => available.id === option.id));
          button.setAttribute('aria-pressed', String(selected[tuner.id] === option.id));
          button.title = !available && option.explanation ? local(option.explanation).text : '';
        }
      }
    }
    for (const row of root.querySelectorAll<HTMLElement>('[data-tuner-category]')) row.hidden = ![...row.querySelectorAll<HTMLFieldSetElement>('[data-tuner]')].some(fieldset => !fieldset.hidden && !fieldset.disabled);
    renderPresets();
    const filterNotice = root.querySelector<HTMLElement>('[data-filter-notice]')!;
    filterNotice.hidden = !configuration.permitted || configurationMatchesDiscovery(payload.discovery, effective, selected);

    root.querySelector<HTMLElement>('.tuner-result')!.hidden = !configuration.permitted;
    const evidence = configuration.evidence[0];
    const facts = evidence ? payload.facts[`${evidence.variantId}|${evidence.setupId}`] : undefined;
    const heading = root.querySelector<HTMLElement>('[data-tuner-result-title]')!;
    const title = name(facts?.name ?? payload.exerciseName);
    heading.textContent = title.text;
    heading.lang = title.lang;
    const status = root.querySelector<HTMLElement>('[data-tuner-status]')!;
    status.hidden = !configuration.permitted || facts?.reviewStatus === 'reviewed';
    if (!facts) text(status, TUNER_UI.unverified);
    else { status.textContent = payload.labels.unreviewed; status.lang = locale; }
    const instructions = root.querySelector<HTMLOListElement>('[data-tuner-instructions]')!;
    const ownInstructions = facts?.instructions?.[locale];
    const lines = ownInstructions ?? facts?.instructions?.en ?? [];
    instructions.replaceChildren(...lines.map((line) => { const item = document.createElement('li'); item.textContent = line; return item; }));
    instructions.hidden = lines.length === 0;
    instructions.lang = ownInstructions ? locale : 'en';
    const sourcePreset = evidence ?? definition.presets.find((preset) => resolveConfiguration(definition, presetSelections(definition, preset)).key === configuration.key);
    const sourceFacts = sourcePreset ? payload.facts[`${sourcePreset.variantId}|${sourcePreset.setupId}`] : undefined;
    const source = root.querySelector<HTMLAnchorElement>('[data-tuner-source]')!;
    source.hidden = !sourceFacts;
    if (sourceFacts) source.href = sourceFacts.href;
    else source.removeAttribute('href');

    for (const region of preview.querySelectorAll<SVGGElement>('.region')) {
      const state = facts?.regions[region.dataset.region!];
      if (state) region.dataset.state = state;
      else delete region.dataset.state;
    }
    const known = facts !== undefined && facts.primary !== 'unknown';
    preview.querySelector<HTMLElement>('[data-tuner-muscles-unknown]')!.hidden = known;
    preview.querySelector<HTMLElement>('[data-tuner-muscles]')!.hidden = !known;
    const muscleNames = (ids: string[]) => ids.map((id) => local(payload.muscles[id] ?? { en: id }).text).join(', ');
    const primary = facts?.primary;
    preview.querySelector<HTMLElement>('[data-tuner-primary]')!.textContent = Array.isArray(primary) ? muscleNames(primary) : '';
    const secondary = Array.isArray(facts?.secondary) ? facts.secondary.filter((id) => !Array.isArray(primary) || !primary.includes(id)) : [];
    const secondaryText = preview.querySelector<HTMLElement>('[data-tuner-secondary]')!;
    secondaryText.textContent = muscleNames(secondary);
    secondaryText.hidden = secondary.length === 0;
    preview.querySelector<HTMLElement>('[data-tuner-secondary-label]')!.hidden = secondary.length === 0;
    if (writeUrl) {
      const params = writeExerciseFilters(writeDiscovery(new URLSearchParams(configurationQuery(definition, selected)), discovery), applyFilters);
      const query = params.toString();
      history.replaceState(null, '', query ? `${location.pathname}?${query}${location.hash}` : `${location.pathname}${location.hash}`);
      updateDiscoveryLinks(discovery, applyFilters);
    }
    root.dispatchEvent(new CustomEvent('configurationchange', { detail: configuration.selections }));
  }

  function renderPresets() {
    const effective = applyFilters ? scopedDiscovery(discovery, control.scope!) : emptyDiscovery();
    const configuration = resolveConfiguration(definition, selected);
    const terms = searchTokens(presetSearch.value);
    let visible = 0;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      const choice = payload.presets.find((choice) => choice.index === Number(button.dataset.preset))!;
      const label = presetLabel(choice, locale, nameMode() === 'en');
      button.textContent = label;
      button.setAttribute('aria-pressed', String(choice.key === configuration.key));
      const matchesFilters = choice.indices.some((index) => presetMatchesDiscovery(payload.discovery, effective, definition.presets[index]!));
      const matchesText = matchesSearch(prepareSearch(`${label} ${presetLabel(choice, 'en')}`), terms);
      button.hidden = !matchesFilters || !matchesText;
      if (!button.hidden) visible++;
    }
    root.querySelector<HTMLElement>('[data-presets-empty]')!.hidden = visible > 0;
    const current = payload.presets.find((choice) => choice.key === configuration.key);
    const summary = root.querySelector<HTMLElement>('[data-preset-current]')!;
    summary.textContent = current ? presetLabel(current, locale, nameMode() === 'en') : TUNER_UI.customPreset.en;
    summary.lang = current && locale === 'de' && nameMode() !== 'en' ? locale : 'en';
  }
  const placePresetMenu = () => {
    const summary = picker.querySelector('summary')!.getBoundingClientRect();
    const menu = picker.querySelector<HTMLElement>('.preset-menu')!;
    const below = innerHeight - summary.bottom;
    picker.toggleAttribute('data-open-up', below < menu.offsetHeight && summary.top > below);
  };
  picker.addEventListener('toggle', () => {
    if (picker.open) { placePresetMenu(); presetSearch.focus(); }
    else { presetSearch.value = ''; renderPresets(); }
  });
  window.addEventListener('resize', () => { if (picker.open) placePresetMenu(); });
  document.addEventListener('click', (event) => {
    if (picker.open && !picker.contains(event.target as Node)) picker.open = false;
  });
  picker.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { picker.open = false; picker.querySelector('summary')!.focus(); }
    else if (event.key === 'ArrowDown' && event.target === presetSearch) {
      event.preventDefault();
      picker.querySelector<HTMLButtonElement>('[data-preset]:not([hidden])')?.focus();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && event.target instanceof HTMLButtonElement) {
      const buttons = [...picker.querySelectorAll<HTMLButtonElement>('[data-preset]:not([hidden])')];
      const index = buttons.indexOf(event.target);
      if (index >= 0) {
        event.preventDefault();
        const next = index + (event.key === 'ArrowDown' ? 1 : -1);
        if (next < 0) presetSearch.focus();
        else buttons[Math.min(next, buttons.length - 1)]?.focus();
      }
    }
  });

  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || !root.contains(button) || button.disabled) return;
    if (button.dataset.preset !== undefined) {
      selected = presetSelections(definition, definition.presets[Number(button.dataset.preset)]!);
      picker.open = false;
      presetSearch.value = '';
      picker.querySelector('summary')!.focus();
    }
    else if (button.dataset.option !== undefined) {
      const id = button.closest<HTMLFieldSetElement>('[data-tuner]')!.dataset.tuner!;
      const tuner = definition.tuners.find(tuner => tuner.id === id)!;
      if (tuner.type !== 'choice') return;
      selected = { ...selected, [id]: selectedTunerOption(tuner, selected[id]!, button.dataset.option) };
    } else return;
    render();
  });
  root.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'number') return;
    selected = { ...selected, [input.name]: input.value === '' && !input.validity.badInput ? null : input.valueAsNumber } satisfies Selections;
    render();
  });
  window.addEventListener('popstate', () => {
    const query = new URLSearchParams(location.search);
    selected = readSelections(definition, query);
    discovery = readDiscovery(query, control.customIds);
    applyFilters = exerciseFiltersEnabled(query);
    applyControl.checked = applyFilters;
    control.set(discovery);
    render();
  });
  document.addEventListener('namechange', () => render(false));
  render();
  root.dataset.ready = 'true';
}
