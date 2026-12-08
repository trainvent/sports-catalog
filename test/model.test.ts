import { beforeAll, describe, expect, it } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { setupName } from '../lib/model/setup-name.ts';
import { validateCatalog, checkRetainedIds } from '../lib/model/validate.ts';
import { adjustDifficulty, forceFrom, resolveAssumptions, resolveMetadata } from '../lib/model/resolve.ts';
import type { Catalog } from '../lib/model/types.ts';

let base: Catalog;
const fresh = () => structuredClone(base);
const messages = async (c: Catalog) => (await validateCatalog(c)).map((i) => `${i.where}: ${i.message}`);

beforeAll(async () => {
  base = await loadCatalog();
});

describe('catalogue data', () => {
  it('validates native records and preserves historical import provenance', async () => {
    expect(await messages(fresh())).toEqual([]);
    const ids = new Set(base.provenance.importMappings.map((a) => a.sourceId));
    expect(ids.size).toBe(base.provenance.freeExerciseDb.entries);
  });

  it('keeps bar and ring muscle-ups as distinct variants of one exercise', () => {
    const muscleUps = base.variants.filter((v) => v.exerciseId === 'muscle-up').map((v) => v.id);
    expect(muscleUps).toEqual(expect.arrayContaining(['muscle-up-strict-overhand', 'muscle-up-strict-false-grip', 'muscle-up-kipping-false-grip']));
    const bar = base.variants.find((v) => v.id === 'muscle-up-strict-overhand')!;
    expect(bar.setups.map((s) => s.setupId)).not.toContain('gymnastic-rings');
  });

  it('keeps pull-up assistance as setup profiles within the Pull-up family', () => {
    const pull = base.variants.find((v) => v.id === 'pull-up')!;
    const setups = new Map(base.setups.map((s) => [s.id, s]));
    const effects = pull.setups.map((p) => setups.get(p.setupId)!.resistance);
    expect(effects).toContainEqual({ device: 'resistance-band', effect: 'assisting' });
    expect(effects).toContainEqual({ device: 'assisted-pull-up-machine', effect: 'assisting' });
  });

  it('groups high pulls and Chin-up under Pull-up without borrowing unknown facts', () => {
    const pullUp = base.exercises.find((exercise) => exercise.id === 'pull-up')!;
    expect(base.exercises.find((exercise) => exercise.id === 'high-pull')).toMatchObject({ status: 'deprecated', replacedBy: ['pull-up'] });
    for (const id of ['high-pull', 'high-pull-chest-to-bar-intent']) {
      const variant = base.variants.find((variant) => variant.id === id)!;
      expect(variant.exerciseId).toBe('pull-up');
      expect(variant.setups.map((pair) => pair.setupId)).toEqual(['straight-bar', 'straight-bar-band-assisted']);
      expect(resolveMetadata(pullUp, variant).balance.value).toBeNull();
      expect(variant.range).toBe('unknown');
    }
    expect(base.exercises.find((exercise) => exercise.id === 'chin-up')).toMatchObject({ status: 'deprecated', replacedBy: ['pull-up'] });
    expect(base.variants.find((variant) => variant.id === 'chin-up')!.exerciseId).toBe('pull-up');
    expect(base.exercises.find((exercise) => exercise.id === 'mike-tyson-push-up')!.status).toBe('active');
  });

  it('records explicit load and count conventions', () => {
    const byId = (id: string) => base.variants.find((v) => v.id === id)!;
    expect(byId('double-kettlebell-snatch').loadConvention).toBe('combined-pair');
    expect(byId('pistol-squat').countBasis).toBe('per-side');
    expect(byId('wall-handstand').unit).toBe('seconds');
  });

  it('loads native imported curls without guessing their unknown classifications', () => {
    const curl = base.variants.find((v) => v.id === 'fedb-hammer-curls')!;
    expect(curl).toMatchObject({ reviewStatus: 'unreviewed', execution: 'unknown', range: 'unknown', grip: 'unknown', unit: 'unknown', loadConvention: 'unknown', level: 'beginner' });
    expect(curl.secondaryMuscles).toEqual([]);
    const exercise = base.exercises.find((e) => e.id === 'fedb-hammer-curls')!;
    expect(exercise).toMatchObject({ familyStatus: 'unresolved', balance: null, static: 'unknown', sourceForce: 'pull' });
  });

  it('maps or flags every Sports reference entry', () => {
    const refs = new Set(base.sportsMapping.entries.map((e) => e.sportsId));
    for (const id of ['local:bar_muscle_up', 'Pullups', 'local:partial_wall_hspu', 'local:pistol_clusters', 'local:cal_intervals']) expect(refs).toContain(id);
    expect(base.sportsMapping.entries.find((e) => e.sportsId === 'local:partial_wall_hspu')!.status).toBe('flagged');
  });

  it('resolves every Cal-Intervals station to a compatible pair', () => {
    const cal = base.composites.find((c) => c.id === 'cal-intervals')!;
    expect(cal.stations).toHaveLength(4);
    expect(cal.stations.every((s) => s.workSeconds === 30 && s.restSeconds === 20)).toBe(true);
  });
});

describe('validation failures', () => {
  it('rejects unknown references and incompatible stations', async () => {
    const c = fresh();
    c.variants.find((v) => v.id === 'pull-up')!.setups.push({ setupId: 'no-such-setup', reviewStatus: 'reviewed' });
    c.composites[0]!.stations[0]!.setupId = 'gymnastic-rings';
    const m = await messages(c);
    expect(m).toContain('variants/pull-up: unknown setup "no-such-setup"');
    expect(m.some((x) => x.includes('is not a compatible setup of "pull-up"'))).toBe(true);
  });

  it('rejects out-of-range balance, difficulty and negative weight factor', async () => {
    const c = fresh();
    c.exercises.find((e) => e.id === 'muscle-up')!.balance = 0.35;
    c.assumptions.entries[0]!.defaultDifficulty = 10.5;
    c.assumptions.entries[0]!.weightFactor = -0.01;
    expect((await messages(c)).length).toBeGreaterThanOrEqual(3);
  });

  it('requires replacedBy for deprecated records', async () => {
    const c = fresh();
    c.exercises.find((e) => e.id === 'dip')!.status = 'deprecated';
    expect((await messages(c)).some((m) => m.startsWith('exercises/dip'))).toBe(true);
  });

  it('retains explicit retirement without inventing a successor', async () => {
    const c=fresh();const exercise=c.exercises.find(e=>e.id==='wrist-shoulder-mobility')!;
    expect(exercise).toMatchObject({status:'deprecated',replacedBy:[]});
    expect(await messages(c)).toEqual([]);
    delete exercise.replacedBy;expect((await messages(c)).some(m=>m.startsWith('exercises/wrist-shoulder-mobility'))).toBe(true);
  });

  it('allows several native variants to cite the same source record', async () => {
    const c = fresh();
    c.variants.find((v) => v.id === 'pull-up-chest-to-bar')!.sources.push({ source: 'free-exercise-db', sourceId: 'Pullups', relation: 'exact' });
    expect(await messages(c)).toEqual([]);
  });

  it('checks historical attribution IDs without consulting the source snapshot', async () => {
    const c = fresh();
    c.variants.find((v) => v.id === 'dip-upright')!.sources.push({ source: 'free-exercise-db', sourceId: 'pullups', relation: 'related' });
    expect((await messages(c)).some((message) => message.includes('unknown source ID "pullups"'))).toBe(true);
  });

  it('rejects German wording that the user has not approved', async () => {
    const c = fresh();
    const variant = c.variants.find((v) => v.id === 'fedb-leg-press')!;
    variant.name.de = 'Beinpresse';
    expect(await messages(c)).toContain('variant:fedb-leg-press: German name has no approved review entry');
    c.review.batches.push({ id: 'x', kind: 'entries', status: 'pending', requestedOn: '2026-12-03', entries: [{ target: 'variant:fedb-leg-press', field: 'name', en: 'Leg Press', de: 'Beinpresse' }] });
    expect(await messages(c)).toContain('variant:fedb-leg-press: German name has no approved review entry');
    c.review.batches.at(-1)!.status = 'approved';
    c.review.batches.at(-1)!.approvedOn = '2026-12-03';
    expect(await messages(c)).toEqual([]);
    variant.name.de = 'Beinpressen';
    expect((await messages(c)).some((m) => m.includes('differs from the approved wording'))).toBe(true);
  });

  it('refuses to drop an ID published in a retained release', () => {
    expect(checkRetainedIds(fresh(), { exercises: new Set(['muscle-up', 'gone']) })).toEqual([
      { where: 'exercises/gone', message: expect.stringContaining('deprecated') },
    ]);
  });
});

describe('native imported records', () => {
  it('retains the specific setup, cleaner name and original alias of a copied machine exercise', () => {
    const exercise = base.exercises.find((e) => e.id === 'fedb-smith-machine-squat')!;
    expect(exercise.name.en).toBe('Squat');
    expect(exercise.aliases).toEqual({ en: ['Smith Machine Squat'] });
    expect(base.variants.find((v) => v.id === 'fedb-smith-machine-squat')!.setups).toEqual([{ setupId: 'smith-machine', reviewStatus: 'unreviewed' }]);
    expect(base.variants.find((v) => v.id === 'fedb-chair-squat')!.setups[0]!.setupId).toBe('barbell-squat-rack');
  });

  it('leaves only the two genuinely unclear imports without specific equipment', () => {
    const vague = base.variants.filter((v) => v.setups.some((p) => ['source-other', 'source-unspecified'].includes(p.setupId))).map((v) => v.id);
    expect(vague.sort()).toEqual(['fedb-atlas-stone-trainer', 'fedb-power-stairs']);
  });

  it('retires exact duplicates with a pointer instead of deleting them', () => {
    const retired = base.exercises.find((e) => e.id === 'fedb-calf-press-on-the-leg-press-machine')!;
    expect(retired).toMatchObject({ status: 'deprecated', replacedBy: ['calf-raise'] });
    expect(base.variants.find((v) => v.id === 'fedb-decline-smith-press')).toMatchObject({ status: 'deprecated', replacedBy: ['bench-press-decline'] });
    expect(base.exercises.find((e) => e.id === 'fedb-smith-machine-decline-press')).toMatchObject({ status: 'deprecated', replacedBy: ['bench-press'] });
  });

  it('leaves no imported exercise on the unspecified machine', () => {
    expect(base.variants.filter((v) => v.setups.some((p) => p.setupId === 'source-machine'))).toEqual([]);
  });


});

describe('setup names', () => {
  const setup = (id: string) => base.setups.find((s) => s.id === id)!;
  it('are generated from the equipment list, counting repeats', () => {
    expect(setup('barbell-squat-rack').name.en).toBe('Barbell, squat rack');
    expect(setup('two-kettlebells').name.en).toBe('2 × Kettlebell');
    expect(setup('no-equipment').name.en).toBe('No equipment');
    expect(setup('support-assisted').name.en).toBe('Equipment not specified');
  });

  it('are German only when every part has a German name', () => {
    const equipment = new Map(base.equipment.map((e) => [e.id, structuredClone(e)]));
    const labels = new Map(base.vocabulary.labels.map((l) => [l.id, l]));
    const rack = setup('barbell-squat-rack');
    expect(setupName(rack, equipment, labels).de).toBe(`${equipment.get('barbell')!.name.de}, ${equipment.get('squat-rack')!.name.de}`);
    delete equipment.get('squat-rack')!.name.de;
    expect(setupName(rack, equipment, labels)).toEqual({ en: 'Barbell, squat rack' });
  });
});

describe('resolution', () => {
  it('derives force from balance without placing unknown at 5', () => {
    expect(forceFrom(0, false)).toMatchObject({ dynamic: 'pull', filters: ['pull'] });
    expect(forceFrom(1, false)).toMatchObject({ dynamic: 'push', filters: ['push'] });
    expect(forceFrom(0.3, false).filters).toEqual(['pull', 'push', 'mixed']);
    expect(forceFrom(null, true)).toMatchObject({ dynamic: null, filters: ['static'] });
    expect(forceFrom(null, 'unknown').filters).toEqual([]);
  });

  it('inherits balance, honours overrides and explicit unknowns', () => {
    const c = fresh();
    const exercise = c.exercises.find((e) => e.id === 'muscle-up')!;
    const variant = c.variants.find((v) => v.id === 'muscle-up-strict-overhand')!;
    expect(resolveMetadata(exercise, variant).balance).toEqual({ value: 0.3, origin: 'exercise' });
    expect(resolveMetadata(exercise, { ...variant, balance: 0 }).balance).toEqual({ value: 0, origin: 'variant' });
    expect(resolveMetadata(exercise, { ...variant, balance: null }).balance).toEqual({ value: null, origin: 'variant' });
    expect(resolveMetadata(exercise, variant, { setupId: 'straight-bar', reviewStatus: 'reviewed', balance: 0.4 }).balance.origin).toBe('pair');
  });

  it('derives difficulty from level with provenance and keeps missing values null', () => {
    const entries = resolveAssumptions(base);
    const hammer = entries.find((e) => e.variantId === 'hammer-curl')!;
    expect(hammer).toMatchObject({ defaultDifficulty: 2, weightFactor: null, difficultyProvenance: { kind: 'level-mapping', level: 'beginner' } });
    const bar = entries.find((e) => e.variantId === 'muscle-up-strict-overhand' && e.setupId === 'straight-bar')!;
    expect(bar).toMatchObject({ defaultDifficulty: 8, weightFactor: 0.04, difficultyProvenance: { kind: 'sports-reviewed', scope: 'variant' } });
    const strict = entries.find((e) => e.variantId === 'handstand-walk-strict')!;
    expect(strict).toMatchObject({ defaultDifficulty: 4, weightFactor: 0 });
  });

  it('applies the Sports load adjustment with the upper bound', () => {
    expect(adjustDifficulty(5, 10, 0.04)).toBeCloseTo(7);
    expect(adjustDifficulty(6, -10, 0.04)).toBeCloseTo(6 / 1.4);
    expect(adjustDifficulty(8, 40, 0.04)).toBe(10);
    expect(adjustDifficulty(5, null, 0.04)).toBeNull();
    expect(adjustDifficulty(null, 5, 0.04)).toBeNull();
  });
});
