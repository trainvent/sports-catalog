import { WORKBOOK_LIMITS, WORKBOOK_REQUEST_VERSION, type WorkbookExerciseReference, type WorkbookRequest, type WorkbookWorkout } from '../../../lib/workbook/request.ts';

export const EXPORT_LIST_KEY = 'sports-catalog:export-list';
export const EXPORT_LIST_EVENT = 'exportlistchange';
export interface ExportListEntry {
  id: string;
  name: string;
  detail: string;
  href: string;
  exercise?: WorkbookExerciseReference;
  workout?: WorkbookWorkout;
}
export interface ExportList { release: string; entries: ExportListEntry[] }
export const EXPORT_LIST_UI = {
  title: { en: 'Export list', de: 'Exportliste' },
  add: { en: 'Add to export list', de: 'Zur Exportliste hinzufügen' },
  added: { en: 'Added to export list.', de: 'Zur Exportliste hinzugefügt.' },
  updated: { en: 'Export list entry updated.', de: 'Eintrag in der Exportliste aktualisiert.' },
  empty: { en: 'Your export list is empty.', de: 'Deine Exportliste ist leer.' },
  remove: { en: 'Remove', de: 'Entfernen' },
  export: { en: 'Export selection', de: 'Auswahl gemeinsam exportieren' },
  browse: { en: 'Choose exercises', de: 'Übungen auswählen' },
  other: { en: 'Complete a training workbook', de: 'Trainingsdatei ergänzen' },
  invalid: { en: 'Resolve the configuration warnings before adding this exercise.', de: 'Bitte löse die Hinweise zur Konfiguration, bevor du diese Übung hinzufügst.' },
  storage: { en: 'The export list could not be saved in this browser.', de: 'Die Exportliste konnte in diesem Browser nicht gespeichert werden.' },
  limit: { en: 'The export list is full. Remove an entry first.', de: 'Die Exportliste ist voll. Entferne zuerst einen Eintrag.' },
  release: { en: 'Your export list belongs to another catalogue version. Export or remove its entries first.', de: 'Deine Exportliste gehört zu einer anderen Katalogversion. Exportiere oder entferne zuerst ihre Einträge.' },
} as const;

export function readExportList(storage: Pick<Storage, 'getItem'>, release: string): ExportList {
  const raw = storage.getItem(EXPORT_LIST_KEY);
  if (!raw) return { release, entries: [] };
  const list = JSON.parse(raw) as ExportList;
  if (!list || typeof list.release !== 'string' || !Array.isArray(list.entries)
    || list.entries.some(entry => !entry || typeof entry.id !== 'string' || typeof entry.name !== 'string' || typeof entry.detail !== 'string' || typeof entry.href !== 'string' || (!entry.exercise && !entry.workout))) throw new Error('storage');
  return list;
}

export function addExportEntry(list: ExportList, release: string, entry: ExportListEntry): ExportList {
  if (list.release !== release && list.entries.length) throw new Error('release');
  const entries = [...list.entries];
  const index = entries.findIndex(previous => previous.id === entry.id);
  if (index >= 0) entries[index] = entry;
  else {
    const count = entries.filter(previous => Boolean(previous.exercise) === Boolean(entry.exercise)).length;
    if (count >= (entry.exercise ? WORKBOOK_LIMITS.exercises : WORKBOOK_LIMITS.workouts)) throw new Error('limit');
    entries.push(entry);
  }
  return { release, entries };
}

export function exportListRequest(list: ExportList, language: 'en' | 'de'): WorkbookRequest {
  return {
    version: WORKBOOK_REQUEST_VERSION, catalogRelease: list.release, language,
    exercises: list.entries.flatMap((entry, index) => entry.exercise ? [{ ...entry.exercise, key: `selection-${index + 1}` }] : []),
    workouts: list.entries.flatMap((entry, index) => entry.workout ? [{ ...entry.workout, key: `selection-${index + 1}` }] : []),
  };
}
