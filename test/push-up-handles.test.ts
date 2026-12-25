import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPushUpHandles, PUSH_UP_HANDLES } from '../site/src/scripts/push-up-handles.ts';
import { footVertices, lowestFootPoint, measurePushUpScene, surfaceVertices } from '../site/src/scripts/push-up-contact.ts';
import { BACK_PLATE } from '../site/src/scripts/push-up-props.ts';

const SAMPLES = 32;
const ASSET = new URL('../site/public/models/push-up/push-up.glb', import.meta.url);
const position = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3());

const MAX_GRIP_GAP = 0.001;

function gripCheck(scene: THREE.Object3D, side: string) {
  const hand = surfaceVertices(scene, name => /^(wrist|finger|metacarpal)/.test(name) && name.endsWith(side));
  const { mesh } = hand[0]!;
  const skin = mesh.geometry.getAttribute('skinIndex');
  const points = new Map<number, THREE.Vector3>();
  const vertices = hand.map(({ index }) => {
    const name = mesh.skeleton.bones[skin.getX(index)]!.name;
    const digit = Number(/^finger(\d)/.exec(name)?.[1] ?? 0);
    const point = new THREE.Vector3();
    points.set(index, point);
    return { point, index, digit };
  });
  const faces: THREE.Triangle[] = [];
  const indices = mesh.geometry.getIndex()!;
  for (let i = 0; i < indices.count; i += 3) {
    const a = points.get(indices.getX(i));
    const b = points.get(indices.getX(i + 1));
    const c = points.get(indices.getX(i + 2));
    if (a && b && c) faces.push(new THREE.Triangle(a, b, c));
  }
  expect(faces.length).toBeGreaterThan(0);
  return (handle: THREE.Object3D) => {
    const { height, gripRadius, gripLength, postRadius } = PUSH_UP_HANDLES;
    handle.updateWorldMatrix(true, false);
    const transform = handle.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const contacts = Array<number>(6).fill(Infinity);
    let extent = 0;
    for (const { point, index, digit } of vertices) {
      mesh.getVertexPosition(index, point).applyMatrix4(transform);
      extent = Math.max(extent, Math.abs(point.x));
      point.y -= height;
      point.x = 0;
      if (digit === 1 ? point.z < 0 : digit === 0 || point.z > 0) {
        contacts[digit] = Math.min(contacts[digit]!, point.length());
      }
    }
    expect(extent).toBeLessThan(gripLength / 2 - postRadius);
    expect(Math.max(...contacts)).toBeLessThan(gripRadius + MAX_GRIP_GAP);
    // Project along the bar so even the interior of a skin triangle must clear the cylinder.
    const origin = new THREE.Vector3();
    const nearest = new THREE.Vector3();
    let minimum = Infinity;
    for (const face of faces) {
      minimum = Math.min(minimum, face.closestPointToPoint(origin, nearest).lengthSq());
    }
    expect(minimum).toBeGreaterThanOrEqual(gripRadius ** 2);
  };
}

it('keeps the supporting hand planted and the free hand behind the back, then restores the two-arm pose', async () => {
  const bytes = await readFile(ASSET);
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const model = new THREE.Group();
  model.add(scene);
  const mixer = new THREE.AnimationMixer(model);
  for (const clip of animations) mixer.clipAction(clip).play();
  const duration = Math.max(...animations.map(clip => clip.duration));
  const { grounding, floorY, pivot } = measurePushUpScene(model, scene, mixer, duration, () => {});
  mixer.setTime(0);
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const hands = createPushUpHandles(scene, model, floorY, pivot.z);
  model.position.y = -floorY;
  const feet = (['L', 'R'] as const).map(side => footVertices(scene, side));
  const checkSupport = gripCheck(scene, 'L');
  const palms = ['L', 'R'].map(side => surfaceVertices(scene, name => /^(wrist|finger|metacarpal)/.test(name) && name.endsWith(side)));
  const joint = (name: string) => position(scene.getObjectByName(name)!);
  const spine = scene.getObjectByName(BACK_PLATE.bone)!;
  for (const withGear of [false, true]) {
    hands.setVisible(withGear);
    hands.setOneArm(true, withGear);
    expect(hands.arms.filter(arm => arm.handle.visible)).toHaveLength(1);
    let support: THREE.Vector3 | undefined;
    for (let frame = 0; frame < SAMPLES; frame++) {
      hands.restore();
      grounding.restore();
      mixer.setTime(duration * frame / SAMPLES);
      grounding.update(hands.pitch());
      hands.update();
      support ??= joint('wristL');
      expect(joint('wristL').distanceTo(support)).toBeLessThan(0.001);
      expect(joint('lowerarm01L').y).toBeGreaterThan(joint('wristL').y);
      expect(joint('footL').distanceTo(joint('footR'))).toBeGreaterThan(0.5);
      for (const foot of feet) expect(Math.abs(lowestFootPoint(foot))).toBeLessThan(0.003);
      const freeHand = spine.worldToLocal(joint('finger3-1R'));
      expect(freeHand.z).toBeLessThan(-0.07);
      expect(Math.abs(freeHand.x)).toBeLessThan(0.1);
      if (withGear) {
        checkSupport(hands.arms[0]!.handle);
        const radial = palms[1]!.map(({ mesh, index }) => {
          const point = spine.worldToLocal(mesh.getVertexPosition(index, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
          return Math.hypot(point.x, point.y - BACK_PLATE.centerAlongSpine);
        });
        expect(Math.min(...radial)).toBeGreaterThan(BACK_PLATE.radius);
      } else expect(Math.abs(lowestFootPoint(palms[0]!))).toBeLessThan(0.003);
    }
  }
  hands.restore();
  grounding.restore();
  hands.setOneArm(false);
  hands.setVisible(false);
  grounding.update(hands.pitch());
  hands.update();
  expect(hands.arms.every(arm => arm.handle.visible)).toBe(true);
  expect(joint('footL').distanceTo(joint('footR'))).toBeLessThan(0.3);
  for (const palm of palms) expect(Math.abs(lowestFootPoint(palm))).toBeLessThan(0.003);
});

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
  const checkGrips = handles.arms.map(arm => gripCheck(scene, arm.side));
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
      checkGrips[index]!(arm.handle);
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
