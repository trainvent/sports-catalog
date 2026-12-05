import * as THREE from 'three';
import { setWorldQuaternion } from './rig-pose.ts';

export const CONTACT_SAMPLES = 16;
const CONTACT_WEIGHT = 0.5;
export type ContactVertex = { mesh: THREE.SkinnedMesh; index: number };

export function surfaceVertices(human: THREE.Object3D, matches: (name: string) => boolean): ContactVertex[] {
  const vertices: ContactVertex[] = [];
  human.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    const indices = object.geometry.getAttribute('skinIndex');
    const weights = object.geometry.getAttribute('skinWeight');
    const joints = new Set(object.skeleton.bones.flatMap((bone, index) => matches(bone.name) ? [index] : []));
    for (let index = 0; index < indices.count; index++) {
      let influence = 0;
      for (let slot = 0; slot < indices.itemSize; slot++) if (joints.has(indices.getComponent(index, slot))) influence += weights.getComponent(index, slot);
      if (influence > CONTACT_WEIGHT) vertices.push({ mesh: object, index });
    }
  });
  return vertices;
}

export function footVertices(human: THREE.Object3D, side: 'L' | 'R') {
  return surfaceVertices(human, (name) => /^(foot|toe)/.test(name) && name.endsWith(side));
}

function lowestVertex(vertices: ContactVertex[], frame?: THREE.Object3D) {
  const point = new THREE.Vector3();
  const inverse = frame?.matrixWorld.clone().invert();
  let height = Infinity;
  let contact: ContactVertex | undefined;
  for (const vertex of vertices) {
    vertex.mesh.getVertexPosition(vertex.index, point).applyMatrix4(vertex.mesh.matrixWorld);
    if (inverse) point.applyMatrix4(inverse);
    if (point.y < height) { height = point.y; contact = vertex; }
  }
  if (!contact) throw new Error('Push-up contact surface is missing');
  return { height, contact };
}

export function lowestFootPoint(vertices: ContactVertex[]) {
  return lowestVertex(vertices).height;
}

export function surfaceHeight(vertices: ContactVertex[], frame: THREE.Object3D) {
  return lowestVertex(vertices, frame).height;
}

export function measurePushUpScene(model: THREE.Object3D, human: THREE.Object3D, mixer: THREE.AnimationMixer, duration: number, onSample: () => void) {
  const bounds = new THREE.Box3();
  const feet = [footVertices(human, 'L'), footVertices(human, 'R')];
  const candidates = new Set<ContactVertex>();
  const toes: THREE.Bone[] = [];
  human.traverse((object) => { if (object instanceof THREE.Bone && /^toe/.test(object.name)) toes.push(object); });
  let sourceToes: THREE.Quaternion[] | undefined;
  const restoreToes = () => {
    if (!sourceToes) return;
    toes.forEach((joint, index) => joint.quaternion.copy(sourceToes![index]!));
    sourceToes = undefined;
  };
  const plantToes = () => {
    sourceToes = toes.map((joint) => joint.quaternion.clone());
    const forward = new THREE.Vector3(0, 0, 1).transformDirection(model.matrixWorld);
    for (const joint of toes) {
      const orientation = joint.getWorldQuaternion(new THREE.Quaternion());
      const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(orientation).normalize();
      setWorldQuaternion(joint, new THREE.Quaternion().setFromUnitVectors(direction, forward).multiply(orientation));
    }
    human.updateMatrixWorld(true);
  };
  let floorY = 0;
  const pivot = new THREE.Vector3();
  for (let sample = 0; sample <= CONTACT_SAMPLES; sample++) {
    restoreToes();
    mixer.setTime(duration * sample / CONTACT_SAMPLES);
    model.updateMatrixWorld(true);
    plantToes();
    bounds.union(new THREE.Box3().setFromObject(model, true));
    const contacts = feet.map((vertices) => lowestVertex(vertices, model));
    for (const { contact } of contacts) candidates.add(contact);
    if (!sample) {
      floorY = Math.min(...contacts.map(({ height }) => height));
      for (const { contact } of contacts) pivot.add(model.worldToLocal(contact.mesh.getVertexPosition(contact.index, new THREE.Vector3()).applyMatrix4(contact.mesh.matrixWorld)));
      pivot.multiplyScalar(1 / contacts.length);
    }
    onSample();
  }
  restoreToes();
  human.updateMatrixWorld(true);
  const contactVertices = [...candidates];
  const sourcePosition = human.position.clone();
  const sourceRotation = human.quaternion.clone();
  const grounding = {
    restore() { restoreToes(); human.position.copy(sourcePosition); human.quaternion.copy(sourceRotation); human.updateMatrixWorld(true); },
    update(pitch = 0) {
      const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
      human.position.sub(pivot).applyQuaternion(rotation).add(pivot);
      human.quaternion.premultiply(rotation);
      human.updateMatrixWorld(true);
      plantToes();
      const contact = lowestVertex(contactVertices, model).height;
      human.position.y += floorY - contact;
      human.updateMatrixWorld(true);
    },
  };
  return { bounds, floorY, pivot, grounding };
}
