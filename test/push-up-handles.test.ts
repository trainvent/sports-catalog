import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPushUpHandles, PUSH_UP_HANDLES } from '../site/src/scripts/push-up-handles.ts';

const SAMPLES = 32;
const ASSET = new URL('../site/public/models/push-up/push-up.glb', import.meta.url);
const position = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3());

it('keeps both hands on fixed handles through the rep, preserving limb lengths and the torso and feet', async () => {
  const bytes = await readFile(ASSET);
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const model = new THREE.Group();
  model.add(scene);
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of animations) mixer.clipAction(clip).play();
  const duration = Math.max(...animations.map((clip) => clip.duration));
  mixer.setTime(0);
  model.updateMatrixWorld(true);
  const floor = new THREE.Box3().setFromObject(model, true).min.y;
  const handles = createPushUpHandles(scene, model, floor, position(scene.getObjectByName('toe3-1L')!).z);
  model.rotation.y = Math.PI / 2;
  model.position.y = -floor;
  model.updateMatrixWorld(true);
  const supportPositions = handles.arms.map((arm) => position(arm.handle));
  handles.setVisible(true);
  for (let frame = 0; frame <= SAMPLES; frame++) {
    handles.restore();
    mixer.setTime(duration * frame / SAMPLES);
    model.updateMatrixWorld(true);
    const foot = position(scene.getObjectByName('footL')!);
    const spine = position(scene.getObjectByName('spine03')!);
    const lengths = handles.arms.map((arm) => [position(arm.shoulder).distanceTo(position(arm.elbow)), position(arm.elbow).distanceTo(position(arm.wrist))]);
    handles.update();
    model.updateMatrixWorld(true);
    handles.arms.forEach((arm, index) => {
      expect(position(arm.wrist).distanceTo(model.localToWorld(arm.target.clone()))).toBeLessThan(0.001);
      expect(position(arm.shoulder).distanceTo(position(arm.elbow))).toBeCloseTo(lengths[index]![0]!, 5);
      expect(position(arm.elbow).distanceTo(position(arm.wrist))).toBeCloseTo(lengths[index]![1]!, 5);
      const side = index ? 'R' : 'L';
      const handCenter = position(scene.getObjectByName(`finger3-1${side}`)!).add(position(scene.getObjectByName(`finger3-3${side}`)!)).multiplyScalar(0.5);
      const grip = arm.handle.localToWorld(new THREE.Vector3(0, PUSH_UP_HANDLES.height, 0));
      expect(handCenter.distanceTo(grip)).toBeLessThan(0.003);
      expect(position(arm.handle).distanceTo(supportPositions[index]!)).toBeLessThan(0.00001);
    });
    expect(position(scene.getObjectByName('footL')!).distanceTo(foot)).toBeLessThan(0.00001);
    expect(position(scene.getObjectByName('spine03')!).distanceTo(spine)).toBeLessThan(0.00001);
  }
  handles.restore();
  const original = handles.arms.map((arm) => arm.wrist.quaternion.clone());
  handles.update();
  handles.setVisible(false);
  handles.restore();
  expect(handles.object.visible).toBe(false);
  handles.arms.forEach((arm, index) => expect(arm.wrist.quaternion.toArray()).toEqual(original[index]!.toArray()));
});
