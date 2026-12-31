import * as T from 'three';

const kneeSpan = 0.084;
const frontSpan = 0.058;
const padOffset = 0.017;
const contactRange = 0.16;

// Linear skinning collapses the surface between the thigh and folded calf.
// Fit a small pad over the kneecap at the bottom, keeping the bones and toes fixed.
export function kneeContact(model, side) {
  const mesh = model
    .getObjectByName('Dermis_Body')
    .children.find((m) => m.material.name !== 'Covered');
  const { position } = mesh.geometry.attributes;
  const { bones, boneInverses } = mesh.skeleton;
  const index = bones.findIndex((bone) => bone.name === 'shin' + side);
  const knee = bones[index];
  const rest = new T.Vector3().setFromMatrixPosition(boneInverses[index].clone().invert());
  const bottom = knee.getWorldPosition(new T.Vector3()).y;
  const points = [];
  let drop = Infinity;
  for (let i = 0; i < position.count; i++) {
    const point = new T.Vector3().fromBufferAttribute(position, i);
    const across = (point.x - rest.x) / frontSpan;
    const along = (point.y - rest.y + padOffset) / kneeSpan;
    const radius = across ** 2 + along ** 2;
    if (radius >= 1 || point.z >= rest.z) continue;
    const weight = (1 - radius) ** 2 * T.MathUtils.smoothstep(rest.z - point.z, 0, frontSpan);
    if (!weight) continue;
    const height = mesh.getVertexPosition(i, new T.Vector3()).y;
    drop = Math.min(drop, height / weight);
    // Convert a vertical displacement to the local blend of the two bones.
    const axis = (x, y, z) => mesh.applyBoneTransform(i, new T.Vector4(x, y, z, 0));
    const basis = new T.Matrix4().makeBasis(axis(1, 0, 0), axis(0, 1, 0), axis(0, 0, 1));
    const offset = new T.Vector3(0, -weight, 0).applyMatrix4(basis.invert());
    points.push({ i, point, offset });
  }
  const value = new T.Vector3();
  let last = 0;
  function apply(amount) {
    if (last === amount) return;
    for (const { i, point, offset } of points) {
      value.copy(point).addScaledVector(offset, amount);
      position.setXYZ(i, value.x, value.y, value.z);
    }
    position.needsUpdate = true;
    last = amount;
  }
  return {
    sync() {
      const height = knee.getWorldPosition(value).y;
      apply(drop * (1 - T.MathUtils.smoothstep(height, bottom, bottom + contactRange)));
    },
    dispose() {
      apply(0);
    },
  };
}
