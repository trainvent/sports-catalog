import * as THREE from 'three';

export function setWorldQuaternion(joint: THREE.Bone, quaternion: THREE.Quaternion) {
  joint.quaternion.copy(joint.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(quaternion).normalize());
  joint.updateWorldMatrix(false, true);
}
