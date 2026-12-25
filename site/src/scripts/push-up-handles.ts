import * as THREE from 'three';
import { surfaceHeight, surfaceVertices } from './push-up-contact.ts';
import { bone, setWorldQuaternion } from './rig-pose.ts';
import { createOneArmPose } from './push-up-one-arm.ts';

export const PUSH_UP_HANDLES = {
  height: 0.1,
  gripRadius: 0.016,
  gripLength: 0.16,
  footLength: 0.2,
  footThickness: 0.016,
  footWidth: 0.035,
  postRadius: 0.009,
  metal: 0x82958f,
  rubber: 0x303738,
  segments: 32,
  reachMargin: 0.00001,
} as const;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const SIDES = ['L', 'R'] as const;

// Measured on the pinned GLB around the 32 mm grip. Angles are absolute
// radians in the palm frame, from the base to the tip of each digit.
const GRASP = {
  pitch: 1.1,
  yaw: -0.32,
  wristToGrip: new THREE.Vector3(-0.022, -0.034, 0.096),
  digits: [
    { bend: [1.09, 0.839, 0.2], spread: [-0.4, -0.08, 0.14], twist: [1.65, 2.2, 2.7] },
    { bend: [0.757, 1.476, 2.565], spread: [0.065, 0.065, 0.065] },
    { bend: [1.03, 1.701, 2.995], spread: [-0.043, -0.043, -0.043] },
    { bend: [1.058, 1.378, 2.728], spread: [-0.1, -0.1, -0.1] },
    { bend: [0.89, 1.004, 2.093], spread: [-0.16, -0.16, -0.16] },
  ],
} as const;

function gripSegment(digit: number, segment: number, mirror: number) {
  const pose = GRASP.digits[digit]!;
  const twist = 'twist' in pose ? pose.twist[segment]! : 0;
  return new THREE.Quaternion().setFromAxisAngle(X_AXIS, pose.bend[segment]!)
    .multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, mirror * pose.spread[segment]!))
    .multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2))
    .multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, mirror * twist));
}

function aim(joint: THREE.Bone, end: THREE.Bone, target: THREE.Vector3) {
  const origin = joint.getWorldPosition(new THREE.Vector3());
  const from = end.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const to = target.clone().sub(origin).normalize();
  setWorldQuaternion(joint, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(joint.getWorldQuaternion(new THREE.Quaternion())));
}

function solveArm(shoulder: THREE.Bone, elbow: THREE.Bone, wrist: THREE.Bone, target: THREE.Vector3, elbowGuide?: THREE.Vector3) {
  const start = shoulder.getWorldPosition(new THREE.Vector3());
  const middle = elbow.getWorldPosition(new THREE.Vector3());
  const end = wrist.getWorldPosition(new THREE.Vector3());
  const upper = start.distanceTo(middle);
  const lower = middle.distanceTo(end);
  const line = target.clone().sub(start);
  const distance = THREE.MathUtils.clamp(line.length(), Math.abs(upper - lower) + PUSH_UP_HANDLES.reachMargin, upper + lower - PUSH_UP_HANDLES.reachMargin);
  line.normalize();
  const pole = (elbowGuide ?? middle).sub(start);
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const away = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const desiredElbow = start.clone().addScaledVector(line, along).addScaledVector(pole, away);
  aim(shoulder, elbow, desiredElbow);
  aim(elbow, wrist, target);
}

export function createPushUpHandles(human: THREE.Object3D, parent: THREE.Object3D, floorY: number, footPivotZ: number) {
  const object = new THREE.Group();
  object.name = 'Push-up handles';
  object.visible = false;
  parent.add(object);
  const metal = new THREE.MeshStandardMaterial({ color: PUSH_UP_HANDLES.metal, roughness: 0.6, metalness: 0.4 });
  const rubber = new THREE.MeshStandardMaterial({ color: PUSH_UP_HANDLES.rubber, roughness: 1 });
  const gripGeometry = new THREE.CylinderGeometry(PUSH_UP_HANDLES.gripRadius, PUSH_UP_HANDLES.gripRadius, PUSH_UP_HANDLES.gripLength, PUSH_UP_HANDLES.segments);
  const postGeometry = new THREE.CylinderGeometry(PUSH_UP_HANDLES.postRadius, PUSH_UP_HANDLES.postRadius, PUSH_UP_HANDLES.height, PUSH_UP_HANDLES.segments);
  const footGeometry = new THREE.BoxGeometry(PUSH_UP_HANDLES.footWidth, PUSH_UP_HANDLES.footThickness, PUSH_UP_HANDLES.footLength);
  const parentQuaternion = parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  const arms = SIDES.map((side) => {
    const shoulder = bone(human, `upperarm01${side}`);
    const elbow = bone(human, `lowerarm01${side}`);
    const wrist = bone(human, `wrist${side}`);
    const sourceWrist = wrist.quaternion.clone();
    const fingers = GRASP.digits.flatMap((pose, digit) => pose.bend.map((_, segment) => {
      const joint = bone(human, `finger${digit + 1}-${segment + 1}${side}`);
      return { joint, sourceQuaternion: joint.quaternion.clone(), floorQuaternion: joint.quaternion.clone(), gripQuaternion: new THREE.Quaternion(), digit, segment };
    }));
    const sourceOrientation = wrist.getWorldQuaternion(new THREE.Quaternion());
    const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(sourceOrientation).normalize();
    const horizontal = direction.clone().setY(0).normalize();
    const flatOrientation = new THREE.Quaternion().setFromUnitVectors(direction, horizontal).multiply(sourceOrientation);
    setWorldQuaternion(wrist, flatOrientation);
    for (const finger of fingers) {
      if (finger.digit) {
        const orientation = finger.joint.getWorldQuaternion(new THREE.Quaternion());
        const from = new THREE.Vector3(0, 1, 0).applyQuaternion(orientation).normalize();
        const to = from.clone().setY(0).normalize();
        setWorldQuaternion(finger.joint, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(orientation));
      }
      finger.floorQuaternion.copy(finger.joint.quaternion);
    }
    human.updateWorldMatrix(true, true);
    const wristOrientation = parentQuaternion.clone().multiply(flatOrientation);
    const localWrist = parent.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()));
    const handSurface = surfaceVertices(human, (name) => /^(wrist|finger|metacarpal)/.test(name) && name.endsWith(side));
    const floorTarget = localWrist.clone();
    floorTarget.y += floorY - surfaceHeight(handSurface, parent);
    const mirror = side === 'L' ? 1 : -1;
    const pitch = new THREE.Quaternion().setFromAxisAngle(X_AXIS, GRASP.pitch);
    const palm = parent.getWorldQuaternion(new THREE.Quaternion()).multiply(pitch);
    const gripOrientation = pitch.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, mirror * GRASP.yaw)).multiply(wristOrientation);
    setWorldQuaternion(wrist, parent.getWorldQuaternion(new THREE.Quaternion()).multiply(gripOrientation));
    for (const finger of fingers) {
      setWorldQuaternion(finger.joint, palm.clone().multiply(gripSegment(finger.digit, finger.segment, mirror)));
      finger.gripQuaternion.copy(finger.joint.quaternion);
    }
    const gripOffset = GRASP.wristToGrip.clone().applyQuaternion(pitch);
    gripOffset.x *= mirror;
    const gripCenter = localWrist.clone().add(gripOffset);
    const handle = new THREE.Group();
    handle.position.set(gripCenter.x, floorY, gripCenter.z);
    const grip = new THREE.Mesh(gripGeometry, rubber);
    grip.rotation.z = Math.PI / 2;
    grip.position.y = PUSH_UP_HANDLES.height;
    handle.add(grip);
    for (const sign of [-1, 1]) {
      const x = sign * PUSH_UP_HANDLES.gripLength / 2;
      const post = new THREE.Mesh(postGeometry, metal);
      post.position.set(x, PUSH_UP_HANDLES.height / 2, 0);
      const foot = new THREE.Mesh(footGeometry, rubber);
      foot.position.set(x, PUSH_UP_HANDLES.footThickness / 2, 0);
      handle.add(post, foot);
    }
    object.add(handle);
    wrist.quaternion.copy(sourceWrist);
    for (const finger of fingers) finger.joint.quaternion.copy(finger.sourceQuaternion);
    human.updateWorldMatrix(true, true);
    const target = new THREE.Vector3(handle.position.x, floorY + PUSH_UP_HANDLES.height, handle.position.z).sub(gripOffset);
    const floorPitch = -Math.atan2(floorTarget.y - localWrist.y, localWrist.z - footPivotZ);
    const handlePitch = -Math.atan2(target.y - localWrist.y, localWrist.z - footPivotZ);
    return { side, shoulder, elbow, wrist, fingers, wristOrientation, gripOrientation, target, floorTarget, handle, floorPitch, handlePitch, gripCenter };
  });
  const single = createOneArmPose(human);
  const modified = [...single.joints, ...arms.flatMap((arm) => [arm.shoulder, arm.elbow, arm.wrist, ...arm.fingers.map((finger) => finger.joint)])];
  let original: THREE.Quaternion[] | undefined;
  let enabled = false;
  let oneArm = false;
  let plate = false;
  const restore = () => {
    if (!original) return;
    modified.forEach((joint, index) => joint.quaternion.copy(original![index]!));
    original = undefined;
    human.updateWorldMatrix(true, true);
  };
  const update = () => {
    original = modified.map((joint) => joint.quaternion.clone());
    human.updateWorldMatrix(true, true);
    const pose = oneArm ? single.apply(plate) : undefined;
    const orientation = parent.getWorldQuaternion(new THREE.Quaternion());
    for (const arm of arms) {
      const free = arm.side === 'R' ? pose : undefined;
      if (free) {
        solveArm(arm.shoulder, arm.elbow, arm.wrist, free.wrist, free.elbow);
        setWorldQuaternion(arm.wrist, free.orientation);
      } else {
        const target = (enabled ? arm.target : arm.floorTarget).clone();
        if (pose) target.add(single.supportOffset(target));
        solveArm(arm.shoulder, arm.elbow, arm.wrist, parent.localToWorld(target), pose?.supportElbow);
        setWorldQuaternion(arm.wrist, orientation.clone().multiply(enabled ? arm.gripOrientation : arm.wristOrientation));
      }
      for (const finger of arm.fingers) finger.joint.quaternion.copy(enabled && !free ? finger.gripQuaternion : finger.floorQuaternion);
      human.updateWorldMatrix(true, true);
    }
  };
  return {
    object, arms, restore, update,
    pitch() { return arms.reduce((sum, arm) => sum + (enabled ? arm.handlePitch : arm.floorPitch), 0) / arms.length; },
    setVisible(value: boolean) { enabled = value; object.visible = value; },
    setOneArm(value: boolean, withPlate = false) {
      oneArm = value;
      plate = withPlate;
      for (const arm of arms) {
        arm.handle.visible = !oneArm || arm.side === 'L';
        arm.handle.position.set(arm.gripCenter.x, floorY, arm.gripCenter.z);
        if (oneArm) arm.handle.position.add(single.supportOffset(arm.target));
      }
    },
  };
}
