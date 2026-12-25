import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { footVertices, lowestFootPoint, measurePushUpScene } from '../site/src/scripts/push-up-contact.ts';

it('places both feet on the rendered floor throughout the push-up', async () => {
  const bytes = await readFile(new URL('../site/public/models/push-up/push-up.glb', import.meta.url));
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const model = new THREE.Group();model.add(scene);
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of animations) mixer.clipAction(clip).play();
  const duration = Math.max(...animations.map((clip) => clip.duration));
  const measured = measurePushUpScene(model, scene, mixer, duration, () => {});
  model.position.y = -measured.floorY;
  const left = footVertices(scene, 'L');const right = footVertices(scene, 'R');
  expect(left.length).toBeGreaterThan(0);expect(right.length).toBeGreaterThan(0);
  for (let frame = 0; frame < 32; frame++) {
    measured.grounding.restore();
    mixer.setTime(duration * frame / 32);model.updateMatrixWorld(true);
    measured.grounding.update();
    expect(Math.abs(lowestFootPoint(left))).toBeLessThan(0.003);
    expect(Math.abs(lowestFootPoint(right))).toBeLessThan(0.003);
    const toeDirection = new THREE.Vector3(0, 1, 0).applyQuaternion(scene.getObjectByName('toe3-1L')!.getWorldQuaternion(new THREE.Quaternion()));
    expect(Math.abs(toeDirection.y)).toBeLessThan(0.05);
  }
});

it('keeps feet and floor-or-handle contacts on the same floor without skin penetrating it', async () => {
  const { createPushUpHandles, PUSH_UP_HANDLES } = await import('../site/src/scripts/push-up-handles.ts');
  const { surfaceVertices } = await import('../site/src/scripts/push-up-contact.ts');
  const bytes = await readFile(new URL('../site/public/models/push-up/push-up.glb', import.meta.url));
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const model = new THREE.Group();model.add(scene);
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of animations) mixer.clipAction(clip).play();
  const duration = Math.max(...animations.map((clip) => clip.duration));
  const measured = measurePushUpScene(model, scene, mixer, duration, () => {});
  mixer.setTime(0);model.updateMatrixWorld(true);
  model.rotation.y = Math.PI / 2;model.updateMatrixWorld(true);
  const hands = createPushUpHandles(scene, model, measured.floorY, measured.pivot.z);
  model.position.y = -measured.floorY;
  const feet = [footVertices(scene, 'L'), footVertices(scene, 'R')];
  const palms = ['L', 'R'].map((side) => surfaceVertices(scene, (name) => /^(wrist|finger|metacarpal)/.test(name) && name.endsWith(side)));
  for (const handlesEnabled of [false, true, false]) {
    hands.setVisible(handlesEnabled);
    for (let frame = 0; frame < 32; frame++) {
      hands.restore();measured.grounding.restore();
      mixer.setTime(duration * (frame + 0.5) / 32);model.updateMatrixWorld(true);
      measured.grounding.update(hands.pitch());hands.update();model.updateMatrixWorld(true);
      for (const vertices of feet) expect(Math.abs(lowestFootPoint(vertices))).toBeLessThan(0.003);
      expect(new THREE.Box3().setFromObject(scene, true).min.y).toBeGreaterThan(-0.003);
      if (!handlesEnabled) {
        for (const vertices of palms) expect(Math.abs(lowestFootPoint(vertices))).toBeLessThan(0.003);
      } else {
        hands.arms.forEach((arm, index) => {
          const side = index ? 'R' : 'L';
          const thumb = arm.handle.worldToLocal(scene.getObjectByName(`finger1-3${side}`)!.getWorldPosition(new THREE.Vector3()));
          expect(thumb.z).toBeLessThan(-PUSH_UP_HANDLES.gripRadius);
          for (const digit of [2, 3, 4, 5]) {
            const joint = scene.getObjectByName(`finger${digit}-2${side}`)!;
            const finger = arm.handle.worldToLocal(joint.getWorldPosition(new THREE.Vector3()));
            expect(finger.z).toBeGreaterThan(PUSH_UP_HANDLES.gripRadius);
            expect(finger.y).toBeLessThan(PUSH_UP_HANDLES.height);
          }
        });
      }
    }
  }
});
