import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { advancePushUp, pushUpTempo } from '../site/src/lib/push-up-tempo.ts';

it('reaches the lowest pose in the actual clip after lowering and returns to plank after pressing', async () => {
  const bytes = await readFile(new URL('../site/public/models/push-up/push-up.glb', import.meta.url));
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const mixer = new AnimationMixer(scene);
  for (const clip of animations) mixer.clipAction(clip).play();
  const clip = animations.find(animation => animation.name === 'Human.rig')!;
  const chest = scene.getObjectByName('spine01')!;
  const height = (time: number) => {
    mixer.setTime(time);
    return chest.getWorldPosition(new Vector3()).y;
  };
  const lowest = Math.min(...Array.from(clip.tracks[0]!.times, height));
  const tempo = pushUpTempo(1, 2);
  const bottom = advancePushUp(0, 2, tempo);
  expect(height(bottom * clip.duration)).toBeCloseTo(lowest, 5);
  expect(height(advancePushUp(bottom, 1, tempo) * clip.duration)).toBeCloseTo(height(0), 5);
});

it('changes either phase from the current pose and carries elapsed time across turns and loops', () => {
  const slowDescent = pushUpTempo(1, 4);
  const slowPress = pushUpTempo(2, 0.5);
  const midwayDown = advancePushUp(0, 2, slowDescent);
  expect(midwayDown).toBe(0.25);
  expect(advancePushUp(midwayDown, 0, slowPress)).toBe(midwayDown);
  const midwayUp = advancePushUp(midwayDown, 1.25, slowPress);
  expect(midwayUp).toBe(0.75);
  expect(advancePushUp(midwayUp, 0.5, slowDescent)).toBe(0);
  expect(advancePushUp(1, 5.25, slowPress)).toBe(0.25);
});

it('uses the standard duration only for missing or invalid phases', () => {
  expect(pushUpTempo(NaN, 4)).toEqual({ concentric: 1, eccentric: 4 });
  expect(pushUpTempo(1.5, 0)).toEqual({ concentric: 1.5, eccentric: 2 });
  expect(pushUpTempo(-2, Infinity)).toEqual({ concentric: 1, eccentric: 2 });
});
