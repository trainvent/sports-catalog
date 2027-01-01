import { modeLabels } from '../../../lib/model/movement-labels.ts';
import { configurationMotion } from '../lib/exercise-motion.ts';
import { defaultSelections, configurationQuery, optionAvailable, presetSelections, readSelections, resolveConfiguration, type Selections } from '../../../lib/model/composition.ts';
import { configurationMatchesDiscovery, emptyDiscovery, presetMatchesDiscovery, projectDiscoveryScope, scopedDiscovery, writeDiscovery, writeExerciseFilters } from '../../../lib/model/discovery.ts';
import { isSquat, SQUAT, squatQuery } from '../lib/squat-family.ts';
import { SPLIT_SQUAT, splitStanceMemory, type SplitStance } from '../lib/split-stance.ts';
import { path } from '../lib/i18n.ts';
import { type bindFilterSidebar, updateDiscoveryLinks } from './filter-sidebar.ts';
import { bindPlanningSeconds } from './planning-seconds.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import type { TunerPayload } from '../lib/tuner-data.ts';
import { TUNER_UI } from '../lib/tuner-ui.ts';
import { nameMode } from './names.ts';
import { presetLabel } from '../lib/tuner-presets.ts';
import { matchesSearch, prepareSearch, searchTokens } from '../../../lib/search.ts';
import { selectedTunerOption, applyTunerWeightDefaults, tempoDefaults, tunerFieldState, tunerProblemText } from '../lib/tuner-controls.ts';

export function bindExerciseTuner(root: HTMLElement, control: ReturnType<typeof bindFilterSidebar>, applyControl: HTMLInputElement) {
  const payload = JSON.parse(root.querySelector('[data-tuner-data]')!.textContent!) as TunerPayload;
  const { definition, locale } = payload;
  const writeTiming = bindPlanningSeconds(root, () => render());
  let selected = defaultSelections(definition);
  const squat = isSquat(definition.id);
  const split = definition.id === SPLIT_SQUAT ? splitStanceMemory(definition) : undefined;
  const effectiveFilters = () => applyControl.checked ? scopedDiscovery(control.read(), control.scope!) : emptyDiscovery();
  const picker = root.querySelector<HTMLDetailsElement>('[data-preset-picker]')!;
  const presetSearch = root.querySelector<HTMLInputElement>('[data-preset-search]')!;
  presetSearch.addEventListener('input', () => renderPresets());
  let projectionKey = '';
  const fieldsets = new Map([...root.querySelectorAll<HTMLFieldSetElement>('[data-tuner]')].map((fieldset) => [fieldset.dataset.tuner!, fieldset]));
  const preview = document.querySelector<HTMLElement>('[data-tuner-preview]')!;
  const local = (value: LocalizedText) => ({ text: value[locale] ?? value.en, lang: value[locale] ? locale : 'en' });
  const name = (value: LocalizedText) => nameMode() === 'en' ? { text: value.en, lang: 'en' } : local(value);
  const text = (element: HTMLElement, value: LocalizedText) => { const result = local(value); element.textContent = result.text; element.lang = result.lang; };

  let previousWeights: Selections | undefined;
  function render(writeUrl = true) {
    selected = applyTunerWeightDefaults(definition, selected, previousWeights);
    previousWeights = selected;
    const configuration = resolveConfiguration(definition, selected);
    if (configuration.permitted) split?.remember(selected);
    const side = split && selected['rear-foot'] === 'side';
    const effective = effectiveFilters();
    const nextKey = JSON.stringify(effective);
    if (projectionKey !== nextKey) {
      control.setAvailable(projectDiscoveryScope(payload.discovery, effective));
      projectionKey = nextKey;
    }
    const active = new Set(configuration.activeTuners.map((tuner) => tuner.id));
    const tempo = tempoDefaults(definition.id, selected);
    const hold = root.querySelector<HTMLElement>('[data-tuner-category="hold"]');
    if (hold) {
      const dynamic = selected.action === 'push-up' || selected['arm-position'] === 'tuck-press';
      hold.hidden = dynamic;
      const mode = document.querySelector<HTMLElement>(`[data-movement-mode="${definition.id}"]`);
      if (mode) mode.textContent = modeLabels[dynamic ? 'dynamic' : 'static'][locale];
    }
    for (const tuner of definition.tuners) {
      const fieldset = fieldsets.get(tuner.id)!;
      if (tuner.id === 'hand-spacing' || tuner.id === 'ring-turn' || tuner.type === 'seconds') {
        fieldset.hidden = !active.has(tuner.id);
        const row = fieldset.closest<HTMLElement>('[data-tuner-category]')!;
        row.hidden = !row.querySelector('fieldset:not([hidden])');
      }
      const field = tunerFieldState(tuner, selected, active);
      fieldset.disabled = field.disabled;
      const problem = configuration.problems.find(problem => problem.tunerId === tuner.id);
      if (split && (tuner.id === 'rear-foot' || tuner.id === 'execution')) {
        fieldset.closest<HTMLElement>('[data-tuner-category]')!.hidden = Boolean(side && !problem);
      }
      const error = fieldset.querySelector<HTMLElement>('[data-tuner-error]')!;
      error.hidden = !problem;
      fieldset.setAttribute('aria-invalid', String(Boolean(problem)));
      if (problem) {
        fieldset.setAttribute('aria-describedby', error.id);
        const message = tunerProblemText(definition, selected, problem);
        const localized = local(message);
        const description = error.querySelector<HTMLElement>('[data-tuner-error-text]')!;
        description.textContent = localized.text;
        description.lang = localized.lang;
      } else fieldset.removeAttribute('aria-describedby');
      if (tuner.type !== 'choice') {
        const input = fieldset.querySelector('input')!;
        const value = tuner.type === 'kilograms' && field.disabled ? 0 : field.value ?? tempo[tuner.id];
        if (document.activeElement !== input) input.value = String(value ?? '');
        input.setAttribute('aria-invalid', String(configuration.problems.some((problem) => problem.tunerId === tuner.id)));
      } else {
        for (const button of fieldset.querySelectorAll<HTMLButtonElement>('[data-option]')) {
          const option = tuner.options.find((option) => option.id === button.dataset.option)!;
          const available = optionAvailable(option, configuration.selections);
          if (split) button.hidden = Boolean(side && !available && field.value !== option.id);
          button.setAttribute('aria-pressed', String(field.value === option.id));
          button.title = !available && option.explanation ? local(option.explanation).text : '';
        }
      }
    }
    for (const row of root.querySelectorAll<HTMLElement>('[data-fixed-choice]')) {
      row.hidden = !row.querySelector('[aria-invalid="true"]');
    }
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

    const { primary, secondary, regions } = facts ?? payload.baseMuscles;
    for (const region of preview.querySelectorAll<SVGGElement>('.region')) {
      const state = regions[region.dataset.region!];
      if (state) region.dataset.state = state;
      else delete region.dataset.state;
    }
    const known = primary !== 'unknown';
    preview.querySelector<HTMLElement>('[data-tuner-muscles-unknown]')!.hidden = known;
    preview.querySelector<HTMLElement>('[data-tuner-muscles]')!.hidden = !known;
    const muscleNames = (ids: string[]) => ids.map((id) => local(payload.muscles[id] ?? { en: id }).text).join(', ');
    preview.querySelector<HTMLElement>('[data-tuner-primary]')!.textContent = Array.isArray(primary) ? muscleNames(primary) : '';
    const secondaryText = preview.querySelector<HTMLElement>('[data-tuner-secondary]')!;
    secondaryText.textContent = Array.isArray(secondary) ? muscleNames(secondary) : '';
    secondaryText.hidden = !secondaryText.textContent;
    preview.querySelector<HTMLElement>('[data-tuner-secondary-label]')!.hidden = secondaryText.hidden;
    if (writeUrl) {
      const discovery = control.read();
      const config = configurationQuery(definition, selected);
      const queryString = squat ? squatQuery(definition.id, config) : config;
      const params = writeExerciseFilters(writeDiscovery(new URLSearchParams(queryString), discovery), applyControl.checked);
      writeTiming(params);
      const query = params.toString();
      const pathname = path(locale, 'exercises', squat ? SQUAT : definition.id);
      history.replaceState(null, '', pathname + (query ? '?' + query : '') + location.hash);
      updateDiscoveryLinks(discovery, applyControl.checked);
    }
    root.dataset.motion = configurationMotion(definition, configuration) ?? '';
    root.dispatchEvent(new CustomEvent('configurationchange', { detail: configuration.selections }));
  }

  function renderPresets() {
    const effective = effectiveFilters();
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
    summary.textContent = current ? presetLabel(current, locale, nameMode() === 'en') : local(TUNER_UI.customPreset).text;
    summary.lang = !current || nameMode() !== 'en' ? locale : 'en';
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
      const before = new Set(resolveConfiguration(definition, selected).activeTuners.map(field => field.id));
      selected = { ...selected, [id]: selectedTunerOption(tuner, selected[id]!, button.dataset.option) };
      for (const field of resolveConfiguration(definition, selected).activeTuners) {
        if (!before.has(field.id) && field.type === 'choice') selected[field.id] ??= field.default;
      }
    } else return;
    render();
  });
  root.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'number' || !fieldsets.has(input.name)) return;
    const value = input.value === '' && !input.validity.badInput ? null : input.valueAsNumber;
    const fallback = tempoDefaults(definition.id, selected)[input.name];
    selected = { ...selected, [input.name]: value === fallback ? null : value };
    render();
  });
  root.addEventListener('focusout', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.value || input.validity.badInput) return;
    const fallback = tempoDefaults(definition.id, selected)[input.name];
    if (fallback !== undefined && selected[input.name] === null) input.value = String(fallback);
  });
  function activate(stance?: SplitStance) {
    if (stance && split) selected = split.switchTo(stance, selected);
    projectionKey = '';
    picker.open = false;
    presetSearch.value = '';
    render();
    root.dataset.ready = 'true';
  }

  function restore(query: URLSearchParams) {
    selected = readSelections(definition, query);
    previousWeights = undefined;
    activate();
  }

  return { root, render, activate, restore };
}
