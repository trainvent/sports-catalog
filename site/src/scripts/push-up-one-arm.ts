import * as THREE from 'three';
import { bone, setWorldQuaternion } from './rig-pose.ts';

// Offsets are in metres in the pinned model's spine frame, with +Y towards the head.
const POSE = {
  supportX: 0.11,
  supportShiftZ: -0.145,
  stanceAngle: 0.23,
  torsoRoll: -0.13,
  wrist: new THREE.Vector3(-0.13, -0.06, -0.09),
  wristBelowPlate: new THREE.Vector3(-0.15, -0.105, -0.095),
  elbow: new THREE.Vector3(-0.42, 0.11, -0.15),
  supportElbow: new THREE.Vector3(0.32, 0.095, -0.055),
  fingers: new THREE.Vector3(0.97, -0.24, 0).normalize(),
  fingersBelowPlate: new THREE.Vector3(0.76, -0.65, 0).normalize(),
};
const UP = new THREE.Vector3(0, 1, 0);
const HAND_BACK = new THREE.Vector3(0, 0, 1);
function handOrientation(fingers: THREE.Vector3) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    HAND_BACK, fingers, HAND_BACK.clone().cross(fingers),
  ));
}
const wristRotation = handOrientation(POSE.fingers);
const wristBelowPlateRotation = handOrientation(POSE.fingersBelowPlate);

export function createOneArmPose(human: THREE.Object3D) {
  const spine = bone(human, 'spine03');
  const torso = bone(human, 'spine04');
  const leftHip = bone(human, 'upperleg01L');
  const rightHip = bone(human, 'upperleg01R');
  const spread = (hip: THREE.Bone, angle: number) => {
    const rotation = new THREE.Quaternion().setFromAxisAngle(UP, angle);
    setWorldQuaternion(hip, rotation.multiply(hip.getWorldQuaternion(new THREE.Quaternion())));
  };
  return {
    joints: [torso, leftHip, rightHip],
    supportOffset(target: THREE.Vector3) {
      return new THREE.Vector3(POSE.supportX - target.x, 0, POSE.supportShiftZ);
    },
    apply(plate: boolean) {
      // Spread about the vertical after grounding, preserving each foot's contact height.
      spread(leftHip, -POSE.stanceAngle);
      spread(rightHip, POSE.stanceAngle);
      torso.rotateY(POSE.torsoRoll);
      torso.updateWorldMatrix(true, true);
      return {
        wrist: spine.localToWorld((plate ? POSE.wristBelowPlate : POSE.wrist).clone()),
        elbow: spine.localToWorld(POSE.elbow.clone()),
        supportElbow: spine.localToWorld(POSE.supportElbow.clone()),
        orientation: spine.getWorldQuaternion(new THREE.Quaternion()).multiply(plate ? wristBelowPlateRotation : wristRotation),
      };
    },
  };
}
