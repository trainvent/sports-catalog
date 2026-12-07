import type { Selections } from '../model/composition.ts';

export const WORKBOOK_REQUEST_VERSION = 1;
export const WORKBOOK_LIMITS = { requestBytes: 512 * 1024, exercises: 100, workouts: 20, stations: 500, text: 1000 } as const;
export interface WorkbookIssue { location: string; code: string; severity: 'error' | 'warning'; message: string }
export type WorkbookExerciseReference = { key: string; variantId: string; setupId: string } | { key: string; exerciseId: string; selections: Selections };
export interface WorkbookStation { exerciseKey: string; sets?: number; repetitions?: number; workSeconds?: number; restSeconds?: number; loadKg?: number; loadMode?: 'added' | 'assistance'; notes?: string }
export type WorkbookWorkout = { key: string; name: string; rounds?: number; stations: WorkbookStation[] } | { key: string; compositeId: string; rounds?: number };
export interface WorkbookRequest { version: typeof WORKBOOK_REQUEST_VERSION; catalogRelease: string; language: 'en' | 'de'; exercises: WorkbookExerciseReference[]; workouts: WorkbookWorkout[] }
export interface WorkbookRequestValidation { request: WorkbookRequest | null; issues: WorkbookIssue[] }
const VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9:_.|/-]*$/;
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const STATION_NUMBERS = ['sets', 'repetitions', 'workSeconds', 'restSeconds', 'loadKg'] as const;

export function validateWorkbookRequest(input: unknown): WorkbookRequestValidation {
  const issues: WorkbookIssue[] = [];
  const error = (location: string, message: string, code = 'invalid_request') => issues.push({ location, code, severity: 'error', message });
  const fields = (value: Record<string, unknown>, allowed: string[], at: string) => {
    for (const key of Object.keys(value)) if (!allowed.includes(key)) error(`${at}.${key}`, 'This field is not supported.', 'unknown_field');
  };
  const text = (value: unknown, at: string, key = false): value is string => {
    if (typeof value !== 'string' || value.trim() === '' || value.length > WORKBOOK_LIMITS.text || INVALID_XML.test(value) || (key && !KEY_PATTERN.test(value))) { error(at, key ? 'Use a nonempty identifier with letters, numbers or identifier punctuation.' : 'Enter nonempty text within the text limit.'); return false; }
    return true;
  };
  const number = (value: unknown, at: string, positiveInteger = false) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (positiveInteger && (!Number.isSafeInteger(value) || value < 1))) error(at, positiveInteger ? 'Enter a positive whole number.' : 'Enter a finite number of zero or more.');
  };
  if (!record(input)) return { request: null, issues: [{ location: '$', code: 'invalid_request', severity: 'error', message: 'Supply a workbook request object.' }] };
  let encoded: string;
  try { encoded = JSON.stringify(input); } catch { return { request: null, issues: [{ location: '$', code: 'invalid_request', severity: 'error', message: 'Supply a JSON-compatible request.' }] }; }
  if (new TextEncoder().encode(encoded).length > WORKBOOK_LIMITS.requestBytes) error('$', 'The request exceeds the supported size.', 'request_limit');
  fields(input, ['version', 'catalogRelease', 'language', 'exercises', 'workouts'], '$');
  if (input.version !== WORKBOOK_REQUEST_VERSION) error('version', 'Use workbook request version 1.', 'unsupported_version');
  if (typeof input.catalogRelease !== 'string' || !VERSION_PATTERN.test(input.catalogRelease)) error('catalogRelease', 'Choose a published catalogue release such as 0.4.0.', 'invalid_release');
  if (input.language !== 'en' && input.language !== 'de') error('language', 'Choose English (en) or German (de).', 'unsupported_language');
  const refs = input.exercises;
  if (!Array.isArray(refs) || refs.length > WORKBOOK_LIMITS.exercises) error('exercises', 'Supply up to 100 exercise references.', 'request_limit');
  const keys = new Set<string>();
  for (const [index, raw] of (Array.isArray(refs) ? refs : []).entries()) {
    const at = `exercises[${index}]`;
    if (!record(raw)) { error(at, 'Supply an exercise reference.'); continue; }
    if (text(raw.key, `${at}.key`, true)) { if (keys.has(raw.key)) error(`${at}.key`, 'Exercise keys must be unique.', 'duplicate_key'); keys.add(raw.key); }
    if ('variantId' in raw || 'setupId' in raw) {
      fields(raw, ['key', 'variantId', 'setupId'], at);
      text(raw.variantId, `${at}.variantId`, true); text(raw.setupId, `${at}.setupId`, true);
    } else {
      fields(raw, ['key', 'exerciseId', 'selections'], at);
      text(raw.exerciseId, `${at}.exerciseId`, true);
      if (!record(raw.selections)) error(`${at}.selections`, 'Supply the exact configuration selections.');
      else for (const [key, value] of Object.entries(raw.selections)) {
        if (!KEY_PATTERN.test(key) || !(value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)))) error(`${at}.selections.${key}`, 'Use a text choice, numeric duration or null.');
        if (typeof value === 'string' && (value.length > WORKBOOK_LIMITS.text || INVALID_XML.test(value))) error(`${at}.selections.${key}`, 'Selection text exceeds the supported limit.');
      }
    }
  }
  const workouts = input.workouts ?? [];
  if (!Array.isArray(workouts) || workouts.length > WORKBOOK_LIMITS.workouts) error('workouts', 'Supply up to 20 workouts.', 'request_limit');
  let stationCount = 0;
  const workoutKeys = new Set<string>();
  for (const [index, raw] of (Array.isArray(workouts) ? workouts : []).entries()) {
    const at = `workouts[${index}]`;
    if (!record(raw)) { error(at, 'Supply a workout reference or ordered stations.'); continue; }
    if (text(raw.key, `${at}.key`, true)) { if (workoutKeys.has(raw.key)) error(`${at}.key`, 'Workout keys must be unique.', 'duplicate_key'); workoutKeys.add(raw.key); }
    if (raw.rounds !== undefined) number(raw.rounds, `${at}.rounds`, true);
    if ('compositeId' in raw) { fields(raw, ['key', 'compositeId', 'rounds'], at); text(raw.compositeId, `${at}.compositeId`, true); continue; }
    fields(raw, ['key', 'name', 'rounds', 'stations'], at); text(raw.name, `${at}.name`);
    if (!Array.isArray(raw.stations)) { error(`${at}.stations`, 'Supply ordered workout stations.'); continue; }
    stationCount += raw.stations.length;
    for (const [stationIndex, station] of raw.stations.entries()) {
      const stationAt = `${at}.stations[${stationIndex}]`;
      if (!record(station)) { error(stationAt, 'Supply a station object.'); continue; }
      fields(station, ['exerciseKey', ...STATION_NUMBERS, 'loadMode', 'notes'], stationAt);
      if (text(station.exerciseKey, `${stationAt}.exerciseKey`, true) && !keys.has(station.exerciseKey)) error(`${stationAt}.exerciseKey`, 'This exercise key is not selected.', 'unknown_exercise_key');
      for (const key of STATION_NUMBERS) if (station[key] !== undefined) number(station[key], `${stationAt}.${key}`, key === 'sets');
      if ((station.loadKg === undefined) !== (station.loadMode === undefined)) error(`${stationAt}.loadKg`, 'Supply load kg and its added/assistance mode together.');
      if (station.loadMode !== undefined && !['added', 'assistance'].includes(String(station.loadMode))) error(`${stationAt}.loadMode`, 'Choose added or assistance.');
      if (station.notes !== undefined && (typeof station.notes !== 'string' || station.notes.length > WORKBOOK_LIMITS.text || INVALID_XML.test(station.notes))) error(`${stationAt}.notes`, 'Notes exceed the supported text limit.');
    }
  }
  if (stationCount > WORKBOOK_LIMITS.stations) error('workouts', 'Supply up to 500 stations in total.', 'request_limit');
  if (!(Array.isArray(refs) && refs.length) && !(Array.isArray(workouts) && workouts.length)) error('exercises', 'Select at least one exercise or composite workout.', 'empty_request');
  if (issues.length) return { request: null, issues };
  return { request: { version: WORKBOOK_REQUEST_VERSION, catalogRelease: input.catalogRelease as string, language: input.language as WorkbookRequest['language'], exercises: refs as WorkbookExerciseReference[], workouts: workouts as WorkbookWorkout[] }, issues };
}
