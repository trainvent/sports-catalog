import { expect, it } from 'vitest';
import { addExportEntry, exportListRequest, readExportList, type ExportListEntry } from '../site/src/lib/export-list.ts';
import { validateWorkbookRequest } from '../lib/workbook/request.ts';
const entry = (id: string, weight = 5): ExportListEntry => ({ id, name: 'Pistol Squat', detail: `${weight} kg`, href: '/de/exercises/pistol-squat/', exercise: { key: 'pistol-squat', exerciseId: 'pistol-squat', selections: { resistance: 'counterweight', 'counterweight-kg': weight } } });

it('keeps distinct configurations and updates the amount of an existing entry in place', () => {
  const initial = { release: '0.4.1', entries: [] };
  const first = addExportEntry(initial, initial.release, entry('pistol?range=full-depth'));
  const second = addExportEntry(first, first.release, entry('pistol?range=box'));
  const updated = addExportEntry(second, second.release, entry('pistol?range=full-depth', 3));
  expect(updated.entries).toHaveLength(2);
  expect(updated.entries[0]!.exercise).toMatchObject({selections:{'counterweight-kg':3}});
  expect(updated.entries[1]!.id).toBe('pistol?range=box');
  expect(first.entries[0]!.detail).toBe('5 kg');
});

it('creates one valid request with unique keys for different configurations and workouts', () => {
  const list = { release: '0.4.1', entries: [entry('full'), entry('box'), { id: 'workout', name: 'Workout', detail: '', href: '/de/composites/example/', workout: { key: 'workout', compositeId: 'example' } }] };
  const request = exportListRequest(list, 'de');
  expect(validateWorkbookRequest(request).issues).toEqual([]);
  expect(request.exercises).toHaveLength(2);
  expect(new Set(request.exercises.map(entry => entry.key)).size).toBe(2);
  expect(request.workouts).toHaveLength(1);
  expect(request.language).toBe('de');
});

it('persists a session list across reads without consuming it', () => {
  const list = { release: '0.4.1', entries: [entry('full')] };
  const storage = { getItem: () => JSON.stringify(list) };
  expect(readExportList(storage, '0.4.1')).toEqual(list);
  expect(readExportList(storage, '0.4.1')).toEqual(list);
  expect(readExportList({ getItem: () => null }, '0.4.1').entries).toEqual([]);
  expect(() => readExportList({ getItem: () => '{' }, '0.4.1')).toThrow();
});

it('rejects mixing releases and adding beyond the request limit but permits updating a full list', () => {
  const full = { release: '0.4.1', entries: Array.from({length:100}, (_, index) => entry(String(index))) };
  expect(() => addExportEntry(full, '0.4.2', entry('new'))).toThrow('release');
  expect(() => addExportEntry(full, '0.4.1', entry('new'))).toThrow('limit');
  expect(addExportEntry(full, '0.4.1', entry('0', 3)).entries).toHaveLength(100);
});
