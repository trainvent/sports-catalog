import type { CompositionCategory, Tuner } from '../../../lib/model/composition.ts';
import type { LocalizedText } from '../../../lib/model/types.ts';

export const TUNER_UI = {
  bodyweight: { en: 'Bodyweight', de: 'Körpergewicht' },
  presets: { en: 'Presets', de: 'Vorlagen' },
  applyFilters: { en: 'Apply filters', de: 'Filter anwenden' },
  searchPresets: { en: 'Search presets', de: 'Vorlagen suchen' },
  customPreset: { en: 'Custom configuration', de: 'Eigene Konfiguration' },
  unspecifiedPreset: { en: '{name} unspecified', de: '{name} nicht angegeben' },
  noPresets: { en: 'No matching presets.', de: 'Keine passenden Vorlagen.' },
  unverified: { en: 'Details for this combination have not been checked yet.', de: 'Die Details dieser Kombination wurden noch nicht geprüft.' },
  choose: { en: 'Choose {name}.', de: 'Bitte {name} auswählen.' },
  invalid: { en: 'Check {name}.', de: 'Bitte {name} prüfen.' },
  incompatible: { en: 'Choose a compatible option for {name}.', de: 'Bitte eine passende Option für {name} auswählen.' },
  conflict: { en: '{choice} cannot be combined with {other}.', de: '{choice} ist nicht mit {other} kombinierbar.' },
  requires: { en: '{choice} requires {required}.', de: '{choice} benötigt {required}.' },
  seconds: { en: 's', de: 's' },
  kilograms: { en: 'kg', de: 'kg' },
  weight: { en: 'Weight', de: 'Gewicht' },
  source: { en: 'View source variant', de: 'Übungsvariante ansehen' },
  equipment: { en: 'Equipment', de: 'Ausrüstung' },
  laterality: { en: 'Laterality', de: 'Seitigkeit' },
  tempo: { en: 'Tempo', de: 'Tempo' },
  concentric: { en: 'Concentric', de: 'Konzentrisch' },
  eccentric: { en: 'Eccentric', de: 'Exzentrisch' },
  hold: { en: 'Hold duration', de: 'Haltedauer' },
  instructions: { en: 'Instructions', de: 'Anleitung' },
  enable: { en: 'Enable JavaScript to change the exercise settings.', de: 'Aktiviere JavaScript, um die Übung anzupassen.' },
  compositions: { en: 'Exercise tuner definitions and preset mappings', de: 'Übungskonfigurationen und Vorlagen' },
  filters: { en: 'Filters', de: 'Filter' },
  any: { en: 'Any', de: 'Alle' },
  outsideFilter: { en: 'Your selection is outside these filters.', de: 'Deine Auswahl liegt außerhalb dieser Filter.' },
  noMatches: { en: 'No matches for these filters.', de: 'Keine Treffer für diese Filter.' },
} satisfies Record<string, LocalizedText>;

export const LEG_USE = {
  heading: { en: 'Legs', de: 'Beine' },
  options: { bilateral: { en: 'Both legs', de: 'Beidbeinig' }, unilateral: { en: 'One leg', de: 'Einbeinig' } },
};

export const SQUAT_UI = {
  stance: { en: 'Stance', de: 'Stand' },
  parallel: { en: 'Parallel', de: 'Parallel' },
  split: { en: 'Split', de: 'Split' },
  side: { en: 'Side Split', de: 'Side Split' },
  front: { en: 'Front Split', de: 'Front Split' },
  pistol: { en: 'Pistol', de: 'Pistol' },
  shrimp: { en: 'Shrimp', de: 'Shrimp' },
  'step-up': { en: 'Step-up', de: 'Step-up' },
  stage: { en: 'Progression', de: 'Stufe' },
} satisfies Record<string, LocalizedText>;

export const SPLIT_FOOT_POSITION = {
  heading: { en: 'Rear foot support', de: 'Ablage für den hinteren Fuß' },
  options: { floor: 'Vorne/hinten', side: 'Seitlich', bench: 'Bank (Bulgarian)', strap: 'Schlingentrainer' } as Record<string, string>,
};

const limbLabels: Record<string, { heading: LocalizedText; options: Record<string, LocalizedText> }> = {
  'Arm use': {
    heading: { en: 'Arms' },
    options: { bilateral: { en: 'Both arms' }, unilateral: { en: 'One arm', de: 'Einarmig' } },
  },
  'Leg use': LEG_USE,
  'Hands on bar': {
    heading: { en: 'Hands on bar', de: 'Hände an der Stange' },
    options: {},
  },
  'Hands on load': {
    heading: { en: 'Hands on load', de: 'Hände am Gewicht' },
    options: {},
  },
};

export function tunerLabels(tuner: Tuner) {
  if (tuner.category !== 'laterality' || tuner.type !== 'choice') return;
  const labels = limbLabels[tuner.name.en];
  if (!labels) return;
  const heading = { ...tuner.name, ...labels.heading };
  const options = Object.fromEntries(tuner.options.map(option => {
    const label = labels.options[option.id];
    return [option.id, label ? { ...label, ...option.name, en: label.en } : option.name];
  }));
  return { heading, options };
}

export const TUNER_ICONS: Record<CompositionCategory, string> = {
  load: '<path d="M5 8h14l2 13H3L5 8Z"/><circle cx="12" cy="5" r="3"/>',
  equipment: '<path d="M7 12h10M4 8v8M7 6v12M17 6v12M20 8v8"/>',
  execution: '<circle cx="13" cy="4" r="2"/><path d="m7 9 4-2 4 4 4 1M11 7l-1 7-5 5M10 14l5 2 2 5M3 9h2M2 13h3"/>',
  range: '<path d="M6 3H3v18h3M18 3h3v18h-3M12 5v14m-3-3 3 3 3-3M9 8l3-3 3 3"/>',
  grip: '<path d="M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7c0 4-2 7-6 7h-1c-2 0-3-1-4-3l-4-5a1.5 1.5 0 0 1 2-2l3 2"/>',
  resistance: '<path d="M3 12h3l2-6 3 12 3-12 2 6h5M3 9v6M21 9v6"/>',
  laterality: '<path d="M12 3v18" stroke-dasharray="2 3"/><rect x="3" y="6" width="5" height="12" rx="2" fill="currentColor"/><rect x="16" y="6" width="5" height="12" rx="2"/>',
  tempo: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6M12 2v4m6 2 2-2M12 10v4l3 2"/>',
};

export const SQUAT_ICONS = {
  legs: '<path d="M5 3h14l1 7-6 1-2-4-2 4-6-1zM6 11l1 8-3 2h5l1-10m4 0 1 10h5l-3-2 1-8"/>',
  stance: '<path d="M4 13C3 10 2 4 6 3c4-1 5 5 4 8l-1 2H4Zm1 3h4v3a2 2 0 0 1-4 0zM20 13c1-3 2-9-2-10-4-1-5 5-4 8l1 2h5Zm-1 3h-4v3a2 2 0 0 0 4 0z"/>',
  execution: '<circle cx="13" cy="4" r="2"/><path d="M21 9h-9l-6 6h10l-2 6h5M7 15l-3 5h4"/>',
  equipment: '<path d="M3 21V4h18v17M1 21h5m12 0h5M3 10h18M7 8v5m10-5v5M9 10v9h6v-9"/>',
  support: '<rect x="2" y="9" width="20" height="4" rx="1"/><path d="m6 13-2 7m14-7 2 7M3 20h3m12 0h3"/>',
  stage: '<path d="M3 20h18V5h-6v5H9v5H3z"/>',
};

export const TEMPO_INPUT = { min: 0, step: 'any', placeholder: '—', holdSeconds: 30 } as const;
