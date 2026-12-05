import * as THREE from 'three';

export const BACK_PLATE = {
  bone: 'spine03',
  radius: 0.16,
  holeRadius: 0.025,
  thickness: 0.025,
  centerAlongSpine: 0.06,
  clearance: 0.008,
  bevel: 0.002,
  segments: 48,
  color: 0x343b3c,
  rimColor: 0x768883,
} as const;

/** Fit a rigid plate above the animated back without changing the source motion. */
export function createBackPlate(human: THREE.Object3D) {
  const bone = human.getObjectByName(BACK_PLATE.bone);
  if (!(bone instanceof THREE.Bone)) throw new Error('Push-up rig has no plate attachment bone');
  const meshes: THREE.SkinnedMesh[] = [];
  human.traverse((object) => { if (object instanceof THREE.SkinnedMesh) meshes.push(object); });
  const shape = new THREE.Shape();
  shape.absarc(0, 0, BACK_PLATE.radius, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, BACK_PLATE.holeRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: BACK_PLATE.thickness,
    bevelEnabled: true,
    bevelSize: BACK_PLATE.bevel,
    bevelThickness: BACK_PLATE.bevel,
    bevelSegments: 2,
    curveSegments: BACK_PLATE.segments,
    steps: 1,
  });
  geometry.translate(0, 0, -BACK_PLATE.thickness / 2);
  const material = new THREE.MeshStandardMaterial({ color: BACK_PLATE.color, roughness: 0.85, metalness: 0.15 });
  const plate = new THREE.Group();
  plate.name = 'Back plate';
  plate.visible = false;
  plate.add(new THREE.Mesh(geometry, material));
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(BACK_PLATE.radius - BACK_PLATE.bevel, BACK_PLATE.bevel, 6, BACK_PLATE.segments),
    new THREE.MeshStandardMaterial({ color: BACK_PLATE.rimColor, roughness: 0.8 }),
  );
  rim.position.z = -BACK_PLATE.thickness / 2;
  plate.add(rim);
  const vertex = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  let backSurface = Infinity;
  const sampleClearance = () => {
    inverse.copy(bone.matrixWorld).invert();
    for (const mesh of meshes) {
      const count = mesh.geometry.getAttribute('position').count;
      for (let index = 0; index < count; index++) {
        mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        const along = vertex.y - BACK_PLATE.centerAlongSpine;
        if (vertex.x ** 2 + along ** 2 <= BACK_PLATE.radius ** 2) backSurface = Math.min(backSurface, vertex.z);
      }
    }
  };
  const attach = () => {
    if (!Number.isFinite(backSurface)) throw new Error('Push-up back surface could not be located');
    plate.position.set(0, BACK_PLATE.centerAlongSpine, backSurface - BACK_PLATE.clearance - BACK_PLATE.thickness / 2 - BACK_PLATE.bevel);
    bone.add(plate);
  };
  return { object: plate, sampleClearance, attach, setVisible(value: boolean) { plate.visible = value; } };
}
