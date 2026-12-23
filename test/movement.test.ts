import { expect, test } from 'vitest';
import { loadCatalog } from '../lib/model/load.ts';
import { movementLabels, movementProfile } from '../lib/model/movement.ts';
import profiles from '../data/movement-patterns.json' with { type: 'json' };

test('every active exercise and variant has a movement profile', async () => {
  const { exercises, variants } = await loadCatalog();
  const ids = exercises.filter(row => row.status === 'active').map(row => row.id);
  expect(Object.keys(profiles).sort()).toEqual(ids.sort());
  for (const variant of variants.filter(row => row.status === 'active'))
    expect(movementProfile(variant.exerciseId), variant.id).toBeDefined();
  expect(new Set(Object.values(profiles).map(p => p.primary))).toEqual(new Set(Object.keys(movementLabels)));
});

test('movement is independent of force and execution mode', () => {
  for (const id of ['fedb-one-handed-hang', 'fedb-plank'])
    expect(movementProfile(id)).toMatchObject({ primary: 'core', mode: 'static' });
  expect(movementProfile('fedb-dead-bug')).toMatchObject({ primary: 'core', mode: 'dynamic' });
  expect(movementProfile('muscle-up')).toMatchObject({ primary: 'pull', secondary: ['push', 'core'] });
  expect(movementProfile('wall-handstand')).toMatchObject({ primary: 'balance', mode: 'static' });
  expect(movementProfile('biceps-curl')?.primary).toBe('isolation');
});
