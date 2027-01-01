import { expect, it } from 'vitest';
import { DATA_RELEASE } from '../lib/config.ts';
import { buildExport } from '../lib/export/build.ts';
import { defaultSelections, readSelections, resolveConfiguration } from '../lib/model/composition.ts';
import { emptyDiscovery } from '../lib/model/discovery.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { exerciseDiscovery } from '../site/src/lib/exercise-discovery.ts';
import { matchingPresetQuery } from '../site/src/lib/discovery-results.ts';
import { tunerData } from '../site/src/lib/tuner-data.ts';
import { mapPrototype } from '../site/src/lib/map-prototype.ts';
import { isSquat, readSquat } from '../site/src/lib/squat-family.ts';

const data = await siteData();
const catalog = JSON.parse(buildExport(data.catalog, DATA_RELEASE).catalog) as WorkbookCatalog;
const skills = data.catalog.variants.filter(v => v.sources.some(s => s.source === 'kinestet-skill-tree'));
const definition = (id: string) => data.catalog.compositions.find(d => d.id === id)!;

it('covers the 70 distinct additions in the map and leaves the four uncertain matches out', () => {
  const sources = new Set(skills.map(v => v.sources.find(s => s.source === 'kinestet-skill-tree')!.sourceId));
  expect(skills).toHaveLength(70);
  expect(sources.size).toBe(70);
  for (const excluded of ['straight-leg-ab-wheel', 'natural-one-leg-press', 'beginner-srimp-squat', '140-v-sit-rn9-c5'])
    expect(sources.has(excluded)).toBe(false);
  const map = mapPrototype(data, 'de');
  for (const v of skills) {
    const node = map.nodes.find(n => n.id === (isSquat(v.exerciseId) ? 'squat' : v.exerciseId))!;
    expect(node.categories, v.id).toContain('calisthenics');
    const link = node.variants.find(item => item.name === v.name.en)!;
    const def = definition(v.exerciseId);
    if (!def) {
      expect(link.href).toBe('/de/variants/' + v.id + '/');
      continue;
    }
    const query = new URLSearchParams(link.href.split('?')[1]);
    if (isSquat(v.exerciseId)) expect(readSquat(query).id).toBe(v.exerciseId);
    const search = matchingPresetQuery(exerciseDiscovery(data, v.exerciseId), { ...emptyDiscovery(), q: v.name.en });
    for (const params of [query, new URLSearchParams(search)]) {
      const result = resolveConfiguration(def, readSelections(def, params));
      expect(result.evidence[0]?.variantId, v.name.en).toBe(v.id);
    }
  }
});

it('exports exact equipment, timings and identities for every new preset and direct variant', () => {
  for (const v of skills) {
    for (const { setupId } of v.setups) {
      const def = definition(v.exerciseId);
      const preset = def?.presets.find(p => p.variantId === v.id && p.setupId === setupId);
      const entry = preset ? { exerciseId: v.exerciseId, selections: preset.selections } : { variantId: v.id, setupId };
      const book = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'en', exercises: [{ key: 'skill', ...entry }] });
      expect(book.ok, v.id).toBe(true);
      const row = book.exercises[0]!;
      expect(row, v.id).toMatchObject({ variantId: v.id, setupId, name: v.name.en });
      expect(row.source!.metadata.force.static, v.id).toBe(v.unit === 'seconds');
      if (!preset) continue;
      const equipment = def.tuners.flatMap(t => t.type === 'choice'
        ? t.options.find(o => o.id === preset.selections[t.id])?.equipmentIds ?? [] : []);
      expect(equipment.sort(), v.id).toEqual([...row.equipmentIds].sort());
    }
  }
});

it('keeps old dip and muscle-up URLs and saved keys valid without conflating them with L-sits', () => {
  for (const id of ['dip', 'muscle-up']) {
    const d = definition(id);
    const old = defaultSelections(d);
    delete old['leg-position'];
    delete old['ring-turn'];
    const previous = resolveConfiguration(d, old);
    expect(previous.permitted).toBe(true);
    expect(previous.key).not.toContain('leg-position');
    const query = new URLSearchParams(previous.key.split('?')[1]);
    expect(resolveConfiguration(d, readSelections(d, query)).key).toBe(previous.key);
    const lSit = resolveConfiguration(d, { ...old, 'leg-position': 'l-sit' });
    expect(lSit.evidence[0]?.variantId).toBe(id + '-l-sit');
    expect(lSit.key).not.toBe(previous.key);
  }
});

it('keeps holds separate from presses and rejects unsupported combinations', () => {
  const planche = definition('planche');
  const hold = defaultSelections(planche);
  expect(resolveConfiguration(planche, hold).activeTuners.every(t => t.type !== 'seconds')).toBe(true);
  expect(resolveConfiguration(planche, { ...hold, action: 'push-up' }).activeTuners.filter(t => t.type === 'seconds')).toHaveLength(2);
  for (const [id, input] of [
    ['planche', { stage: 'lean', action: 'push-up' }],
    ['planche', { stage: 'tuck-straddle', equipment: 'floor' }],
    ['handstand-push-up', { 'hand-support': 'rings' }],
    ['muscle-up', { execution: 'jumping', 'leg-position': 'l-sit' }],
    ['pistol-squat', { support: 'smith', range: 'elevated-partial' }],
    ['push-up', { 'hand-direction': 'turned-out' }],
    ['pull-up', { 'bar-hands': 'one', grip: 'mixed' }],
  ] as const) {
    const d = definition(id);
    expect(resolveConfiguration(d, { ...defaultSelections(d), ...input }).permitted, id).toBe(false);
  }
});

it('keeps parallel bars as a Planche setup and exports the selected movement and equipment', () => {
  const d = definition('planche');
  const display = tunerData(data, d, 'de').definition;
  const equipment = display.tuners.find(t => t.id === 'equipment')!;
  expect(equipment.type === 'choice' && equipment.options.find(o => o.id === 'parallel-bars')?.name.de).toBe('Barren');
  for (const action of ['hold', 'push-up']) {
    for (const stage of ['lean', 'tuck', 'tuck-straddle', 'straddle', 'full']) {
      const selections = { equipment: 'parallel-bars', action, stage };
      const result = resolveConfiguration(d, selections);
      if (stage === 'lean' || (stage === 'tuck-straddle' && action === 'hold')) {
        expect(result.permitted).toBe(false);
        continue;
      }
      expect(result.evidence).toHaveLength(1);
      const book = prepareWorkbook(catalog, { version: 1, catalogRelease: DATA_RELEASE, language: 'de',
        exercises: [{ key: 'bars', exerciseId: d.id, selections }] });
      expect(book.ok).toBe(true);
      expect(book.exercises[0]).toMatchObject({
        variantId: result.evidence[0]!.variantId, setupId: 'parallel-bars', equipmentIds: ['parallel-bars'],
        source: { metadata: { force: { static: action === 'hold' } } },
      });
    }
  }
});
