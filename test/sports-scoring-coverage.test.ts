import { expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { buildExport } from '../lib/export/build.ts';
import { DATA_RELEASE } from '../lib/config.ts';
import { prepareWorkbook } from '../lib/workbook/prepare.ts';
import { scoringRequirements } from '../lib/workbook/scoring-requirements.ts';
import type { WorkbookCatalog } from '../lib/audit/workbook-coverage.ts';

const native = await loadCatalog();
const catalog = JSON.parse(buildExport(native, DATA_RELEASE).catalog) as WorkbookCatalog;
const targets = native.sportsMapping.entries.filter((entry) => entry.status === 'mapped' && !entry.composite).flatMap((entry) => entry.targets);
const prepared = prepareWorkbook(catalog, {
  version: 1, catalogRelease: DATA_RELEASE, language: 'en',
  exercises: targets.map((target, index) => ({ key: `e${index}`, ...target })),
  workouts: [{ key: 'workout_fixed_1', compositeId: 'cal-intervals' }],
});

it('provides scoring data for every mapped Sports definition and every composite station', () => {
  expect(prepared.ok).toBe(true);
  expect(prepared.exercises).toHaveLength(34);
  expect(prepared.exercises.filter(e => e.variantId === 'pull-up-chest-to-bar')).toHaveLength(1);
  expect(scoringRequirements(prepared)).toEqual([]);
  expect(prepared.stations).toHaveLength(4);
  for (const exercise of prepared.exercises) {
    expect(exercise.source?.countBasis).not.toBe('unknown');
    expect(exercise.source?.loadConvention).not.toBe('unknown');
    expect(exercise.source?.planning.difficultyProvenance.kind).not.toBe('none');
    expect(exercise.source?.planning.weightFactorProvenance.kind).not.toBe('none');
  }
});

it('retains reviewed qualitative force without fabricating a numeric balance or skill level', () => {
  const high = prepared.exercises.find((exercise) => exercise.variantId === 'high-pull')!;
  expect(high.display.force).toBe('pull');
  expect(high.source!.metadata.balance.value).toBeNull();
  expect(high.source!.metadata.force.dynamic).toBeNull();
  expect(high.display).not.toHaveProperty('level');
  expect(high.source!.gaps.map((gap) => gap.field)).toContain('balance');
});

it('keeps canonical exercise units separate from circuit durations and approvals specific to their setups', () => {
  const mike = prepared.exercises.find((exercise) => exercise.variantId === 'mike-tyson-push-up')!;
  expect(mike.display.unit).toBe('reps');
  const station = prepared.stations.find((station) => station.exerciseKey === mike.key)!;
  expect(station.prescription).toMatchObject({ workSeconds: 30, restSeconds: 20 });
  const pistol = (setupId: string) => prepared.exercises.find((exercise) => exercise.variantId === 'pistol-squat' && exercise.setupId === setupId)!.source!.planning;
  expect(pistol('no-equipment')).toMatchObject({ defaultDifficulty: 8, weightFactor: 0.03 });
  expect(pistol('support-assisted').defaultDifficulty).toBe(2);
  expect(pistol('counterweight').defaultDifficulty).toBe(4);
  expect(prepared.exercises.find((exercise) => exercise.variantId === 'handstand-walk-strict')!.source!.planning.defaultDifficulty).toBe(4);
});

it('exports the approved hanging/support force conventions and excludes the retired open-ended block', () => {
  for(const [variantId,force,balance] of [['inverted-ring-pike','pull',0],['handstand-walk','push',1],['handstand-walk-strict','push',1]] as const){
    const exercise=prepared.exercises.find(e=>e.variantId===variantId)!;
    expect(exercise.display.force).toBe(force);expect(exercise.source!.metadata.balance.value).toBe(balance);
    expect(exercise.source!.sources.exercise).toContainEqual(expect.objectContaining({revision:'user-approved-2026-12-08'}));
  }
  expect(prepared.exercises.some(e=>e.variantId==='wrist-shoulder-mobility')).toBe(false);
  expect(prepared.exercises.every(e=>e.display.force!=='unknown')).toBe(true);
  expect(native.exercises.find(e=>e.id==='wrist-shoulder-mobility')).toMatchObject({status:'deprecated',replacedBy:[]});
});


it('provides a specific two-minute static stretch routine without reactivating the retired vague block', () => {
  const exercise=prepared.exercises.find(e=>e.variantId==='wrist-shoulder-stretch-routine')!;
  expect(exercise.display.force).toBe('static');
  expect(exercise.display.unit).toBe('seconds');
  expect(exercise.source!.metadata.balance.value).toBeNull();
  expect(exercise.source!.planning).toMatchObject({defaultDifficulty:1,weightFactor:0});
  expect(exercise.display.instructions).toContain('120 seconds');
  for(const name of ['Wrist flexor stretch','Wrist extensor stretch','Cross-body shoulder stretch'])expect(exercise.display.instructions).toContain(name);
  expect(native.exercises.find(e=>e.id==='wrist-shoulder-mobility')!.status).toBe('deprecated');
});
