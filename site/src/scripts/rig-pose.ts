import * as THREE from 'three';

export function bone(human: THREE.Object3D, name: string) {
  const found = human.getObjectByName(name);
  if (!(found instanceof THREE.Bone)) throw new Error(`Missing push-up bone: ${name}`);
  return found;
}

export function setWorldQuaternion(joint: THREE.Bone, quaternion: THREE.Quaternion) {
  joint.quaternion.copy(joint.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(quaternion).normalize());
  joint.updateWorldMatrix(false, true);
}
