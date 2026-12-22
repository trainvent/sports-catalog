import { beforeAll, expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { planningSecondsPerUnit } from '../lib/model/planning-time.ts';
import { resolveAssumptions } from '../lib/model/resolve.ts';
import { buildExport } from '../lib/export/build.ts';
import { validateCatalog } from '../lib/model/validate.ts';
import { resolveWorkbookPair } from '../lib/audit/workbook-coverage.ts';
import type { Catalog } from '../lib/model/types.ts';

let catalog: Catalog;
beforeAll(async () => { catalog = await loadCatalog(); });

it('uses shared defaults for repetitions and distances, preserving timed and unknown units', () => {
  const assumptions = catalog.assumptions;
  expect(planningSecondsPerUnit(assumptions, 'pull-up', 'straight-bar', 'reps')).toBe(3);
  expect(planningSecondsPerUnit(assumptions, 'handstand-walk', 'no-equipment', 'metres')).toBe(2);
  expect(planningSecondsPerUnit(assumptions, 'bear-crawl', 'no-equipment', 'seconds')).toBe(1);
  expect(planningSecondsPerUnit(assumptions, 'unknown', 'unknown', 'unknown')).toBeNull();
});

it('prefers an explicit setup time, then a variant time, before the shared fallback', () => {
  const assumptions = structuredClone(catalog.assumptions);
  const provenance = assumptions.planningTime!.provenance;
  assumptions.entries = [
    {variantId:'pull-up',setupId:null,planningSecondsPerUnit:4,defaultDifficulty:null,weightFactor:null,provenance},
    {variantId:'pull-up',setupId:'straight-bar',planningSecondsPerUnit:5,defaultDifficulty:null,weightFactor:null,provenance},
  ];
  expect(planningSecondsPerUnit(assumptions,'pull-up','straight-bar','reps')).toBe(5);
  expect(planningSecondsPerUnit(assumptions,'pull-up','rings','reps')).toBe(4);
  assumptions.entries[1]!.planningSecondsPerUnit = null;
  expect(planningSecondsPerUnit(assumptions,'pull-up','straight-bar','reps')).toBe(4);
  expect(planningSecondsPerUnit(assumptions,'dip-upright','parallel-bars','reps')).toBe(3);
});

it('carries resolved timing through catalogue exports and workbook preparation', () => {
  expect(resolveAssumptions(catalog).find(row=>row.variantId==='pull-up'&&row.setupId==='straight-bar')?.planningSecondsPerUnit).toBe(3);
  const exported = buildExport(catalog, 'test');
  const explosive = resolveWorkbookPair(JSON.parse(exported.catalog), {variantId:'pull-up-explosive',setupId:'straight-bar'});
  expect(explosive).toMatchObject({status:'resolved',row:{planning:{secondsPerUnit:2.5}}});
  const result = resolveWorkbookPair(JSON.parse(exported.catalog), {variantId:'handstand-walk',setupId:'no-equipment'});
  expect(result.status).toBe('resolved');
  if(result.status==='resolved') expect(result.row.planning.secondsPerUnit).toBe(2);
});

it('does not invent timing for profiles without time defaults', () => {
  const assumptions=structuredClone(catalog.assumptions);
  delete assumptions.planningTime;
  expect(planningSecondsPerUnit(assumptions,'pull-up','straight-bar','reps')).toBeNull();
  expect(planningSecondsPerUnit(assumptions,'bear-crawl','no-equipment','seconds')).toBe(1);
});

it('rejects nonpositive defaults and explicit time estimates', async () => {
  for(const field of ['secondsPerRep','secondsPerMetre'] as const){
    const invalid=structuredClone(catalog);
    invalid.assumptions.planningTime![field]=0;
    expect((await validateCatalog(invalid)).some(issue=>issue.where.includes('sports-assumptions'))).toBe(true);
  }
  const invalid=structuredClone(catalog);
  invalid.assumptions.entries[0]!.planningSecondsPerUnit=-1;
  expect((await validateCatalog(invalid)).some(issue=>issue.where.includes('sports-assumptions'))).toBe(true);
});
