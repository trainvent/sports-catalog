import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BACK_PLATE, createBackPlate } from '../site/src/scripts/push-up-props.ts';

const FIT_SAMPLES = 16;
const SAMPLES = 32;
const ASSET = new URL('../site/public/models/push-up/push-up.glb', import.meta.url);

describe('push-up plate attachment', () => {
  it('follows the torso and clears the animated back throughout a full repetition', async () => {
    const bytes = await readFile(ASSET);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const { scene, animations } = await new GLTFLoader().parseAsync(buffer, '');
    const mixer = new THREE.AnimationMixer(scene);
    for (const clip of animations) mixer.clipAction(clip).play();
    const duration = Math.max(...animations.map((clip) => clip.duration));
    const prop = createBackPlate(scene);
    for (let frame = 0; frame <= FIT_SAMPLES; frame++) {
      mixer.setTime(duration * frame / FIT_SAMPLES);
      scene.updateMatrixWorld(true);
      prop.sampleClearance();
    }
    prop.attach();
    expect(prop.object.visible).toBe(false);
    prop.setVisible(true);
    const localPosition = prop.object.position.clone();
    const worldPositions: THREE.Vector3[] = [];
    const inverse = new THREE.Matrix4();
    const vertex = new THREE.Vector3();
    let nearest = Infinity;
    for (let frame = 0; frame <= SAMPLES; frame++) {
      mixer.setTime(duration * (frame + 0.5) / (SAMPLES + 1));
      scene.updateMatrixWorld(true);
      worldPositions.push(prop.object.getWorldPosition(new THREE.Vector3()));
      inverse.copy(prop.object.matrixWorld).invert();
      scene.traverse((object) => {
        if (!(object instanceof THREE.SkinnedMesh)) return;
        for (let index = 0; index < object.geometry.getAttribute('position').count; index++) {
          object.getVertexPosition(index, vertex).applyMatrix4(object.matrixWorld).applyMatrix4(inverse);
          const radius = Math.hypot(vertex.x, vertex.y);
          if (radius > BACK_PLATE.radius || radius < BACK_PLATE.holeRadius) continue;
          const separation = vertex.z - BACK_PLATE.thickness / 2 - BACK_PLATE.bevel;
          nearest = Math.min(nearest, separation);
        }
      });
      expect(prop.object.position.equals(localPosition)).toBe(true);
      const bone = prop.object.parent!;
      expect(worldPositions.at(-1)!.y).toBeGreaterThan(bone.getWorldPosition(new THREE.Vector3()).y);
    }
    expect(nearest).toBeGreaterThan(0);
    expect(nearest).toBeLessThan(BACK_PLATE.clearance * 2);
    expect(worldPositions.some((position) => position.distanceTo(worldPositions[0]!) > 0.05)).toBe(true);
    prop.setVisible(false);
    expect(prop.object.visible).toBe(false);
    expect(prop.object.position.equals(localPosition)).toBe(true);
  });
});
