import { crc32 } from 'node:zlib';
import { expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { buildExport } from '../lib/export/build.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { defaultSelections } from '../lib/model/composition.ts';
import { validateWorkbookRequest, WORKBOOK_LIMITS } from '../lib/workbook/request.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { generateWorkbook } from '../lib/workbook/generate.ts';

const native = await loadCatalog();
const catalog = JSON.parse(buildExport(native, '0.4.0').catalog) as WorkbookCatalog;
const pair = { key: 'pull', variantId: 'pull-up', setupId: 'straight-bar' };

it('exports German headers and existing translations without changing configuration identity', () => {
  const prepared = prepareWorkbook(catalog, { version: 1, catalogRelease: '0.4.0', language: 'de', exercises: [pair] });
  expect(prepared.ok).toBe(true);
  expect(prepared.request?.language).toBe('de');
  const row = prepared.exercises[0]!;
  expect(row.name).toBe(catalog.variants.find((variant) => variant.id === 'pull-up')!.name.de);
  expect(row.display.unit).toBe('Wdh.');
  expect(row.display.force).toBe('Ziehen');
  expect(row.display.primaryMuscles).toContain('Latissimus');
  const files = unzip(generateWorkbook(prepared));
  expect(files.get('xl/workbook.xml')).toContain('name="Übungsbibliothek"');
  expect(files.get('xl/tables/table1.xml')).toContain('Standardschwierigkeit (0–10)');
  expect(files.get('xl/worksheets/sheet1.xml')).toContain('catalog:pull-up|straight-bar');
});

it('uses English fallback and reports missing German translations', () => {
  const snapshot = structuredClone(catalog);
  const variant = snapshot.variants.find((variant) => variant.id === 'pull-up')!;
  delete variant.name.de;
  const prepared = prepareWorkbook(snapshot, { version: 1, catalogRelease: '0.4.0', language: 'de', exercises: [pair] });
  expect(prepared.exercises[0]!.name).toBe(variant.name.en);
  expect(prepared.issues).toContainEqual(expect.objectContaining({ severity: 'warning', message: expect.stringContaining('name.de') }));
});
const request = (exercises: unknown[] = [pair], workouts: unknown[] = []) => ({ version: 1, catalogRelease: '0.4.0', language: 'en', exercises, workouts });

function unzip(bytes: Uint8Array): Map<string, string> {
  const files = new Map<string, string>();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 0; view.getUint32(offset, true) === 0x04034b50;) {
    expect(view.getUint16(offset + 8, true)).toBe(0);
    const size = view.getUint32(offset + 18, true);
    const nameSize = view.getUint16(offset + 26, true);
    const start = offset + 30 + nameSize;
    const body = bytes.subarray(start, start + size);
    expect(crc32(body)).toBe(view.getUint32(offset + 14, true));
    files.set(new TextDecoder().decode(bytes.subarray(offset + 30, start)), new TextDecoder().decode(body));
    offset = start + size;
  }
  return files;
}

it('validates versioned requests without accepting ambiguous names, unknown fields or invalid prescriptions', () => {
  expect(validateWorkbookRequest(request()).request?.version).toBe(1);
  for (const invalid of [
    { ...request(), version: 2 }, { ...request(), catalogRelease: '../main' }, { ...request(), language: 'fr' },
    request([{ ...pair, name: 'Pull-up' }]), request([pair, pair]), request([{ key: 'x', exerciseId: 'pull-up', selections: { execution: Infinity } }]),
    request([pair], [{ key: 'a', name: 'A', stations: [{ exerciseKey: 'missing' }] }]),
    request([pair], [{ key: 'a', name: 'A', stations: [{ exerciseKey: 'pull', sets: 0 }] }]),
    request([pair], [{ key: 'a', name: 'A', stations: [{ exerciseKey: 'pull', loadKg: 0 }] }]),
    request([pair], [{ key: 'a', name: 'A', stations: [{ exerciseKey: 'pull', repetitions: NaN }] }]),
  ]) expect(validateWorkbookRequest(invalid).request).toBeNull();
  expect(validateWorkbookRequest(request(Array.from({ length: WORKBOOK_LIMITS.exercises + 1 }, (_, index) => ({ ...pair, key: `x${index}` })))).issues.some((issue) => issue.code === 'request_limit')).toBe(true);
});

it('preserves repeated station order and zeros while deduplicating catalogue definitions', () => {
  const prepared = prepareWorkbook(catalog, request([pair, { ...pair, key: 'same' }], [{ key: 'a', name: '=private workout title', stations: [{ exerciseKey: 'pull', repetitions: 0, loadKg: 0, loadMode: 'added', notes: '=private station note' }, { exerciseKey: 'same', workSeconds: 30 }, { exerciseKey: 'pull', workSeconds: 0 }] }]));
  expect(prepared.ok).toBe(true);
  expect(prepared.exercises).toHaveLength(1);
  expect(prepared.stations.map((station) => station.index)).toEqual([0, 1, 2]);
  expect(prepared.stations[0]!.prescription).toMatchObject({ repetitions: 0, loadKg: 0 });
  const output = [...unzip(generateWorkbook(prepared)).values()].join('\n');
  expect(output).not.toContain('private workout');
  expect(output).not.toContain('private station');
});

it('extracts composite dependencies without inventing a per-session round prescription', () => {
  const composite = catalog.composites!.find((entry) => entry.status === 'active')!;
  const prepared = prepareWorkbook(catalog, request([], [{ key: 'circuit', compositeId: composite.id }]));
  expect(prepared.ok).toBe(true);
  expect(prepared.stations.map((station) => station.prescription.workSeconds)).toEqual(composite.stations.map((station) => station.workSeconds));
  expect(prepared.stations).toHaveLength(composite.stations.length);
  expect(prepared.exercises.length).toBeGreaterThan(0);
  if (composite.rounds === 'per-session') expect(prepared.stations[0]!.rounds).toBeUndefined();
});

it('rejects wrong release pins, retired references and incompatible pairs before writing', () => {
  expect(prepareWorkbook(catalog, { ...request(), catalogRelease: '0.3.0' }).issues[0]?.code).toBe('release_mismatch');
  for (const ref of [{ ...pair, variantId: 'chin-up-one-arm' }, { ...pair, variantId: 'missing' }, { ...pair, setupId: 'two-kettlebells' }]) {
    const prepared = prepareWorkbook(catalog, request([ref]));
    expect(prepared.ok).toBe(false);
    expect(() => generateWorkbook(prepared)).toThrow();
  }
});

it('keeps new complete configurations available without borrowing source muscles, instructions or coefficients', () => {
  const definition = catalog.compositions!.find((entry) => entry.id === 'handstand-push-up')!;
  const prepared = prepareWorkbook(catalog, request([{ key: 'freestanding', exerciseId: definition.id, selections: { ...defaultSelections(definition), 'foot-support': 'none' } }]));
  expect(prepared.ok).toBe(true);
  expect(prepared.exercises[0]!.source).toBeNull();
  expect(prepared.issues.some((issue) => issue.code === 'unverified_configuration')).toBe(true);
  const xml = unzip(generateWorkbook(prepared)).get('xl/worksheets/sheet1.xml')!;
  expect(xml).not.toContain('Kick yourself up');
  expect(xml).toContain('&quot;weightFactor&quot;:null');
  const invalid = prepareWorkbook(catalog, request([{ key: 'bad', exerciseId: definition.id, selections: { ...defaultSelections(definition), invented: 'yes' } }]));
  expect(invalid.ok).toBe(false);
});

it('writes exactly one Library sheet with typed zero, unknown states, literal text and traceable versions', () => {
  const fixture = structuredClone(catalog);
  fixture.variants.find((variant) => variant.id === pair.variantId)!.name.en = '=1+2 & <literal>';
  const entry = fixture.sportsAssumptions.entries.find((entry) => entry.variantId === pair.variantId && entry.setupId === pair.setupId)!;
  entry.defaultDifficulty = 0; entry.weightFactor = 0;
  const prepared = prepareWorkbook(fixture, request());
  const bytes = generateWorkbook(prepared);
  expect(bytes).toEqual(generateWorkbook(prepared));
  const files = unzip(bytes);
  const wb = files.get('xl/workbook.xml')!;
  expect(wb.match(/<sheet /g)).toHaveLength(1);
  expect(wb).toContain('name="Library"');
  const xml = files.get('xl/worksheets/sheet1.xml')!;
  expect(xml).toContain('<c r="A3" s="0" t="inlineStr"><is><t xml:space="preserve">=1+2 &amp; &lt;literal&gt;</t>');
  expect(xml).toContain('<c r="E3" s="4"><v>0</v></c>');
  expect(xml).toContain('<c r="F3" s="3"><v>0</v></c>');
  expect(xml).toContain('hidden="1"');
  expect([...files.values()].join('\n')).not.toContain('<f>');
  expect(files.get('docProps/custom.xml')).toContain('SportsCatalog.Release');
  expect(files.get('docProps/custom.xml')).toContain('0.4.0');
  expect(files.get('xl/tables/table1.xml')).toContain('name="ExerciseArsenal"');
  expect(files.get('xl/tables/table1.xml')).not.toContain('name="Level"');
  expect(files.get('xl/tables/table1.xml')).toContain('<tableColumns count="12">');
  expect(files.get('docProps/custom.xml')).toContain('catalog-library-2');
  expect(files.get('xl/styles.xml')).toContain('formatCode="0.0%"');
});
