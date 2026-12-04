import { nameMode } from './names.ts';

const GROUPS = ['equipment', 'force', 'level', 'execution', 'range', 'grip', 'resistance', 'review'] as const;

interface State {
  q: string;
  muscle: Set<string>;
  facets: Map<string, Set<string>>;
}

function readUrl(): State {
  const params = new URLSearchParams(location.search);
  const set = (key: string) => new Set((params.get(key) ?? '').split(',').filter(Boolean));
  return {
    q: params.get('q') ?? '',
    muscle: set('muscle'),
    facets: new Map(GROUPS.map((g) => [g, set(g)])),
  };
}

function writeUrl(state: State) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.muscle.size) params.set('muscle', [...state.muscle].join(','));
  for (const [key, values] of state.facets) if (values.size) params.set(key, [...values].join(','));
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

const words = (value: string | undefined) => (value ? value.split(' ') : []);

/** Selected muscles a card works only as secondary muscles; empty when one is primary. */
function secondaryOnly(card: HTMLElement, state: State): string[] {
  if (words(card.dataset.primary).some((r) => state.muscle.has(r))) return [];
  return words(card.dataset.secondary).filter((r) => state.muscle.has(r));
}

const WORD_SEPARATORS = /[\s\-/(),.]+/;
const searchTerms = (query: string) => query.toLowerCase().split(WORD_SEPARATORS).filter(Boolean);

const searchable = new WeakMap<HTMLElement, string>();

function matches(card: HTMLElement, state: State, terms: string[]): boolean {
  if (!searchable.has(card)) {
    const text = card.dataset.search ?? '';
    const joined = text.split(/\s+/).filter((w) => w.includes('-')).map((w) => w.replaceAll('-', ''));
    searchable.set(card, ` ${[...searchTerms(text), ...joined].join(' ')}`);
  }
  const text = searchable.get(card)!;
  if (!terms.every((term) => text.includes(` ${term}`))) return false;
  for (const [key, selected] of state.facets) {
    if (selected.size && !words(card.dataset[key]).some((v) => selected.has(v))) return false;
  }
  if (state.muscle.size) {
    const regions = [...words(card.dataset.primary), ...words(card.dataset.secondary)];
    if (!regions.some((r) => state.muscle.has(r))) return false;
  }
  return true;
}

export function initBrowse() {
  const root = document.getElementById('browse')!;
  const search = document.getElementById('q') as HTMLInputElement;
  const list = document.getElementById('results')!;
  const cards = [...list.querySelectorAll<HTMLElement>(':scope > li')];
  let ordered = cards;
  const count = document.getElementById('result-count')!;
  const chips = document.getElementById('chips')!;
  const clear = document.getElementById('clear')!;
  const empty = document.getElementById('empty')!;
  const labels: Record<string, string> = JSON.parse(document.getElementById('filter-labels')!.textContent!);
  const regions = [...root.querySelectorAll<SVGGElement>('.region')];
  const sidebar = root.querySelector<HTMLElement>('.sidebar')!;
  const toggle = root.querySelector<HTMLButtonElement>('.filters-toggle')!;
  const more = document.getElementById('show-more')!;
  const pageSize = Number(root.dataset.pageSize);
  let limit = pageSize;
  const state = readUrl();

  const inputs = () => [...root.querySelectorAll<HTMLInputElement>('input[type=checkbox], input[type=radio]')];

  function syncInputs() {
    search.value = state.q;
    for (const input of inputs()) {
      if (input.name === 'muscle') input.checked = state.muscle.has(input.value);
      else input.checked = state.facets.get(input.name)?.has(input.value) ?? false;
    }
  }

  function chip(label: string, remove: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = `${label} ×`;
    button.setAttribute('aria-label', root.dataset.removeTemplate!.replace('{name}', label));
    button.addEventListener('click', () => {
      remove();
      syncInputs();
      render();
    });
    return button;
  }

  function updateOptions(details: Element) {
    const fieldset = details.querySelector<HTMLElement>('fieldset.long');
    if (!fieldset) return;
    const term = details.querySelector<HTMLInputElement>('.option-search')!.value.trim().toLowerCase();
    const expanded = fieldset.dataset.expanded === 'true';
    for (const label of fieldset.querySelectorAll<HTMLElement>('label')) {
      const checked = label.querySelector('input')!.checked;
      const show = term ? label.dataset.text!.includes(term) : expanded || checked || label.dataset.common === 'true';
      label.toggleAttribute('data-hidden', !show);
    }
    const toggle = details.querySelector<HTMLButtonElement>('.show-all')!;
    toggle.hidden = term !== '';
    toggle.textContent = expanded ? toggle.dataset.fewer! : toggle.dataset.all!;
  }
  const longGroups = [...root.querySelectorAll('.sidebar details')].filter((d) => d.querySelector('fieldset.long'));
  for (const details of longGroups) {
    details.querySelector('.option-search')!.addEventListener('input', () => updateOptions(details));
    details.querySelector('.show-all')!.addEventListener('click', () => {
      const fieldset = details.querySelector<HTMLElement>('fieldset.long')!;
      fieldset.dataset.expanded = String(fieldset.dataset.expanded !== 'true');
      updateOptions(details);
    });
  }

  function render({ keepLimit = false } = {}) {
    if (!keepLimit) limit = pageSize;
    const terms = searchTerms(state.q);
    let visible = 0;
    const secondary = new Map(ordered.map((card) => [card, state.muscle.size ? secondaryOnly(card, state) : []]));
    const ranked = ordered.slice().sort((a, b) => Number(secondary.get(a)!.length > 0) - Number(secondary.get(b)!.length > 0));
    list.append(...ranked);
    for (const card of ranked) {
      const show = matches(card, state, terms);
      card.hidden = !show || visible >= limit;
      if (show) visible++;
      const note = card.querySelector<HTMLElement>('.match-note')!;
      const muscles = secondary.get(card)!;
      note.hidden = muscles.length === 0;
      note.textContent = muscles.length ? ` · ${root.dataset.secondaryTemplate!.replace('{muscles}', muscles.map((m) => labels[`region:${m}`] ?? m).join(', '))}` : '';
    }
    const remaining = visible - limit;
    more.hidden = remaining <= 0;
    more.textContent = root.dataset.moreTemplate!.replace('{count}', String(Math.min(remaining, pageSize)));
    count.textContent = visible === 1 ? root.dataset.countOne! : root.dataset.countTemplate!.replace('{count}', String(visible));
    empty.hidden = visible > 0;
    for (const region of regions) region.setAttribute('data-state', state.muscle.has(region.dataset.region!) ? 'selected' : '');
    chips.replaceChildren(
      ...[...state.muscle].map((m) => chip(labels[`muscle:${m}`] ?? m, () => state.muscle.delete(m))),
      ...[...state.facets].flatMap(([key, values]) => [...values].map((v) => chip(labels[`${key}:${v}`] ?? v, () => values.delete(v)))),
    );
    clear.hidden = chips.childElementCount === 0 && !state.q;
    writeUrl(state);
    for (const details of longGroups) updateOptions(details);
  }

  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.type === 'checkbox') {
      const set = input.name === 'muscle' ? state.muscle : state.facets.get(input.name);
      if (!set) return;
      if (input.checked) set.add(input.value);
      else set.delete(input.value);
    }
    render();
  });
  search.addEventListener('input', () => {
    state.q = search.value.trim();
    render();
  });
  for (const region of regions) {
    region.addEventListener('click', () => {
      const id = region.dataset.region!;
      if (state.muscle.has(id)) state.muscle.delete(id);
      else state.muscle.add(id);
      syncInputs();
      render();
    });
  }
  more.addEventListener('click', () => {
    limit += pageSize;
    render({ keepLimit: true });
  });
  clear.addEventListener('click', () => {
    state.q = '';
    state.muscle.clear();
    for (const values of state.facets.values()) values.clear();
    syncInputs();
    render();
  });
  toggle.addEventListener('click', () => {
    const collapsed = sidebar.dataset.collapsed === 'true';
    sidebar.dataset.collapsed = String(!collapsed);
    toggle.setAttribute('aria-expanded', String(collapsed));
  });

  const collator = new Intl.Collator(document.documentElement.lang);
  const sortBy = (mode: 'local' | 'en') => {
    const key = mode === 'en' ? 'sortEn' : 'sortLocal';
    const sorted = cards.slice().sort(
      (a, b) => Number(b.dataset.reviewed === 'true') - Number(a.dataset.reviewed === 'true') || collator.compare(a.dataset[key] ?? '', b.dataset[key] ?? ''),
    );
    ordered = sorted;
    render({ keepLimit: true });
  };
  document.addEventListener('namechange', (event) => sortBy((event as CustomEvent<'local' | 'en'>).detail));
  if (nameMode() === 'en') sortBy('en');

  syncInputs();
  render();
}
