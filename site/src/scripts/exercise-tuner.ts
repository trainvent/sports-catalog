import { compositionFilterParameter, configurationQuery, matchesCompositionFilters, optionAvailable, optionMatchesFilters, presetMatchesFilters, presetSelections, readCompositionFilters, readSelections, resolveConfiguration, type Selections } from '../../../lib/model/composition.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';
import type { TunerPayload } from '../lib/tuner-data.ts';
import { TUNER_UI } from '../lib/tuner-ui.ts';
import { nameMode } from './names.ts';

export function initExerciseTuners() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-exercise-tuner]')) init(root);
}

function init(root: HTMLElement) {
  const payload = JSON.parse(root.querySelector('[data-tuner-data]')!.textContent!) as TunerPayload;
  const { definition, locale } = payload;
  let selected = readSelections(definition, new URLSearchParams(location.search));
  let filters = readCompositionFilters(definition, new URLSearchParams(location.search));
  const fieldsets = new Map([...root.querySelectorAll<HTMLFieldSetElement>('[data-tuner]')].map((fieldset) => [fieldset.dataset.tuner!, fieldset]));
  const preview = document.querySelector<HTMLElement>('[data-tuner-preview]')!;
  const local = (value: LocalizedText) => ({ text: value[locale] ?? value.en, lang: value[locale] ? locale : 'en' });
  const name = (value: LocalizedText) => nameMode() === 'en' ? { text: value.en, lang: 'en' } : local(value);
  const text = (element: HTMLElement, value: LocalizedText) => { const result = local(value); element.textContent = result.text; element.lang = result.lang; };

  function render(writeUrl = true) {
    const configuration = resolveConfiguration(definition, selected);
    const active = new Set(configuration.activeTuners.map((tuner) => tuner.id));
    for (const tuner of definition.tuners) {
      const fieldset = fieldsets.get(tuner.id)!;
      fieldset.hidden = !active.has(tuner.id);
      if (tuner.type === 'seconds') {
        const input = fieldset.querySelector('input')!;
        if (document.activeElement !== input) input.value = selected[tuner.id] === null ? '' : String(selected[tuner.id]);
        input.setAttribute('aria-invalid', String(configuration.problems.some((problem) => problem.tunerId === tuner.id)));
      } else {
        for (const button of fieldset.querySelectorAll<HTMLButtonElement>('[data-option]')) {
          const option = tuner.options.find((option) => option.id === button.dataset.option)!;
          const available = optionAvailable(option, configuration.selections);
          const matchesFilter = optionMatchesFilters(definition, filters, tuner.id, option.id);
          button.hidden = !matchesFilter && configuration.selections[tuner.id] !== option.id;
          button.disabled = !available;
          button.setAttribute('aria-pressed', String(configuration.selections[tuner.id] === option.id));
          button.title = !available && option.explanation ? local(option.explanation).text : '';
        }
      }
    }
    for (const category of root.querySelectorAll<HTMLElement>('[data-tuner-category]')) {
      const visible = [...category.querySelectorAll<HTMLFieldSetElement>('[data-tuner]')].filter((fieldset) => !fieldset.hidden);
      category.hidden = visible.length === 0;
      for (const fieldset of visible) fieldset.classList.toggle('tuner-single', visible.length === 1 || fieldset.querySelector('input[type="number"]') !== null);
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      const preset = definition.presets[Number(button.dataset.preset)]!;
      const expected = resolveConfiguration(definition, presetSelections(definition, preset));
      button.setAttribute('aria-pressed', String(expected.key === configuration.key));
      button.hidden = !presetMatchesFilters(definition, filters, preset);
    }
    for (const control of root.querySelectorAll<HTMLElement>('[data-composition-filter]')) {
      const value = filters[control.dataset.compositionFilter!] ?? '';
      for (const button of control.querySelectorAll<HTMLButtonElement>('[data-filter-option]')) button.setAttribute('aria-pressed', String(button.dataset.filterOption === value));
    }
    const filterNotice = root.querySelector<HTMLElement>('[data-filter-notice]');
    if (filterNotice) filterNotice.hidden = !configuration.permitted || matchesCompositionFilters(definition, filters, configuration.selections);

    const problem = root.querySelector<HTMLElement>('[data-tuner-problem]')!;
    const first = configuration.problems[0];
    problem.hidden = !first;
    if (first) {
      const tunerName = local(definition.tuners.find((tuner) => tuner.id === first.tunerId)!.name).text;
      const message = first.explanation ?? (first.kind === 'missing' ? TUNER_UI.choose : first.kind === 'invalid' ? TUNER_UI.invalid : TUNER_UI.incompatible);
      const messageText = local(message);
      problem.textContent = messageText.text.replace('{name}', tunerName);
      problem.lang = messageText.lang;
    }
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
      const params = new URLSearchParams(configurationQuery(definition, selected));
      for (const filter of definition.filters ?? []) if (filters[filter.id]) params.set(compositionFilterParameter(filter.id), filters[filter.id]!);
      const query = params.toString();
      history.replaceState(null, '', query ? `${location.pathname}?${query}${location.hash}` : `${location.pathname}${location.hash}`);
      for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
        const url = new URL(link.href);
        url.search = query;
        link.href = url.href;
      }
    }
  }

  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || !root.contains(button) || button.disabled) return;
    if (button.dataset.filterOption !== undefined) {
      const id = button.closest<HTMLElement>('[data-composition-filter]')!.dataset.compositionFilter!;
      filters = { ...filters, [id]: button.dataset.filterOption || null };
    } else if (button.dataset.preset !== undefined) selected = presetSelections(definition, definition.presets[Number(button.dataset.preset)]!);
    else if (button.dataset.option !== undefined) {
      const id = button.closest<HTMLFieldSetElement>('[data-tuner]')!.dataset.tuner!;
      selected = { ...selected, [id]: button.dataset.option };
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
    filters = readCompositionFilters(definition, query);
    render();
  });
  document.addEventListener('namechange', () => render(false));
  render();
  root.dataset.ready = 'true';
}
