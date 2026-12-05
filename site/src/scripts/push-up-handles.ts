import * as THREE from 'three';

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
  segments: 16,
  fingerCurl: [0.4, 1, 0.65],
  thumbCurl: 0.2,
  reachMargin: 0.00001,
} as const;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const SIDES = ['L', 'R'] as const;

function bone(human: THREE.Object3D, name: string) {
  const found = human.getObjectByName(name);
  if (!(found instanceof THREE.Bone)) throw new Error(`Missing push-up bone: ${name}`);
  return found;
}

function setWorldQuaternion(joint: THREE.Bone, quaternion: THREE.Quaternion) {
  joint.quaternion.copy(joint.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(quaternion));
  joint.updateWorldMatrix(false, true);
}

function aim(joint: THREE.Bone, end: THREE.Bone, target: THREE.Vector3) {
  const origin = joint.getWorldPosition(new THREE.Vector3());
  const from = end.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const to = target.clone().sub(origin).normalize();
  setWorldQuaternion(joint, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(joint.getWorldQuaternion(new THREE.Quaternion())));
}

function solveArm(shoulder: THREE.Bone, elbow: THREE.Bone, wrist: THREE.Bone, target: THREE.Vector3) {
  const start = shoulder.getWorldPosition(new THREE.Vector3());
  const middle = elbow.getWorldPosition(new THREE.Vector3());
  const end = wrist.getWorldPosition(new THREE.Vector3());
  const upper = start.distanceTo(middle);
  const lower = middle.distanceTo(end);
  const line = target.clone().sub(start);
  const distance = THREE.MathUtils.clamp(line.length(), Math.abs(upper - lower) + PUSH_UP_HANDLES.reachMargin, upper + lower - PUSH_UP_HANDLES.reachMargin);
  line.normalize();
  const pole = middle.sub(start);
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const away = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const desiredElbow = start.clone().addScaledVector(line, along).addScaledVector(pole, away);
  aim(shoulder, elbow, desiredElbow);
  aim(elbow, wrist, target);
}

export function createPushUpHandles(human: THREE.Object3D, parent: THREE.Object3D, floorY: number) {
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
    const fingers = Array.from({ length: 5 }, (_, digit) => Array.from({ length: 3 }, (_, segment) => {
      const joint = bone(human, `finger${digit + 1}-${segment + 1}${side}`);
      return { joint, quaternion: joint.quaternion.clone(), angle: digit ? PUSH_UP_HANDLES.fingerCurl[segment]! : PUSH_UP_HANDLES.thumbCurl };
    })).flat();
    const wristOrientation = parentQuaternion.clone().multiply(wrist.getWorldQuaternion(new THREE.Quaternion()));
    const localWrist = parent.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()));
    for (const finger of fingers) finger.joint.quaternion.copy(finger.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, finger.angle));
    human.updateWorldMatrix(true, true);
    const proximal = bone(human, `finger3-1${side}`).getWorldPosition(new THREE.Vector3());
    const distal = bone(human, `finger3-3${side}`).getWorldPosition(new THREE.Vector3());
    const gripCenter = parent.worldToLocal(proximal.add(distal).multiplyScalar(0.5));
    const gripOffset = gripCenter.clone().sub(localWrist);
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
    for (const finger of fingers) finger.joint.quaternion.copy(finger.quaternion);
    human.updateWorldMatrix(true, true);
    const target = new THREE.Vector3(handle.position.x, floorY + PUSH_UP_HANDLES.height, handle.position.z).sub(gripOffset);
    return { shoulder, elbow, wrist, fingers, wristOrientation, target, handle };
  });
  const modified = arms.flatMap((arm) => [arm.shoulder, arm.elbow, arm.wrist, ...arm.fingers.map((finger) => finger.joint)]);
  let original: THREE.Quaternion[] | undefined;
  let enabled = false;
  const restore = () => {
    if (!original) return;
    modified.forEach((joint, index) => joint.quaternion.copy(original![index]!));
    original = undefined;
    human.updateWorldMatrix(true, true);
  };
  const update = () => {
    if (!enabled) return;
    original = modified.map((joint) => joint.quaternion.clone());
    human.updateWorldMatrix(true, true);
    const orientation = parent.getWorldQuaternion(new THREE.Quaternion());
    for (const arm of arms) {
      solveArm(arm.shoulder, arm.elbow, arm.wrist, parent.localToWorld(arm.target.clone()));
      setWorldQuaternion(arm.wrist, orientation.clone().multiply(arm.wristOrientation));
      for (const finger of arm.fingers) finger.joint.quaternion.copy(finger.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, finger.angle));
      human.updateWorldMatrix(true, true);
    }
  };
  return { object, arms, restore, update, setVisible(value: boolean) { enabled = value; object.visible = value; } };
}
