import type { CompositionCategory } from '../../../lib/model/composition.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';

export const TUNER_UI = {
  presets: { en: 'Presets' },
  unverified: { en: 'Details for this combination have not been checked yet.' },
  choose: { en: 'Choose {name}.' },
  invalid: { en: 'Check {name}.' },
  incompatible: { en: 'Choose a compatible option for {name}.' },
  seconds: { en: 's' },
  source: { en: 'View source variant' },
  equipment: { en: 'Equipment' },
  laterality: { en: 'Laterality' },
  tempo: { en: 'Tempo' },
  instructions: { en: 'Instructions' },
  enable: { en: 'Enable JavaScript to change the exercise settings.' },
  compositions: { en: 'Exercise tuner definitions and preset mappings' },
  filters: { en: 'Filters' },
  any: { en: 'Any' },
  outsideFilter: { en: 'Your selection is outside this filter.' },
} satisfies Record<string, LocalizedText>;

export const TUNER_ICONS: Record<CompositionCategory, string> = {
  equipment: '<path d="M7 12h10M4 8v8M7 6v12M17 6v12M20 8v8"/>',
  execution: '<circle cx="13" cy="4" r="2"/><path d="m7 9 4-2 4 4 4 1M11 7l-1 7-5 5M10 14l5 2 2 5M3 9h2M2 13h3"/>',
  range: '<path d="M6 3H3v18h3M18 3h3v18h-3M12 5v14m-3-3 3 3 3-3M9 8l3-3 3 3"/>',
  grip: '<path d="M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7c0 4-2 7-6 7h-1c-2 0-3-1-4-3l-4-5a1.5 1.5 0 0 1 2-2l3 2"/>',
  resistance: '<path d="M3 12h3l2-6 3 12 3-12 2 6h5M3 9v6M21 9v6"/>',
  laterality: '<path d="M12 3v18" stroke-dasharray="2 3"/><rect x="3" y="6" width="5" height="12" rx="2" fill="currentColor"/><rect x="16" y="6" width="5" height="12" rx="2"/>',
  tempo: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6M12 2v4m6 2 2-2M12 10v4l3 2"/>',
};

export const TUNER_FILTER_ICON = '<path d="M3 4h18l-7 8v7l-4 2v-9Z"/>';

export const TEMPO_INPUT = { min: 0, step: 'any', placeholder: '—' } as const;
