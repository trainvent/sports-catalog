import * as T from 'three';

export function jointOverlay(root) {
  // Hide equipment branches while Three.js collects the body joints.
  const loads = root
    .getObjectsByProperty('isBone', true)
    .filter((bone) => bone.name.startsWith('Prop') && !bone.parent.name.startsWith('Prop'))
    .map((bone) => ({ bone, parent: bone.parent }));
  for (const { bone } of loads) bone.removeFromParent();
  const helper = new T.SkeletonHelper(root);
  for (const { bone, parent } of loads) parent.add(bone);
  return helper;
}

const visibleLayers = {
  Bone: ['Bone'],
  Core: ['Bone', 'Core'],
  Muscle: ['Bone', 'Core', 'Muscle'],
  Fat: ['Fat'],
  Dermis: ['Dermis'],
  Athlete: [],
};
const soleOpacity = 0.46;
const equipment = /^(?:Prop_|(?:Grip|Foot-?1|Post-?1)[LR]$)/;

const clothing = /^(?:Training_shirt|Shorts_Hip|Sleeve|Sock|Lace|Trainer|Outsole)/;

// Meshes meet at the joints. Blend towards the same normal on either side
// in the moving joint frame, independent of the camera and body orientation.
const skinning = '#include <skinning_vertex>';
const tissue = new Set(['Dermis', 'Skin', 'Fat']);

export function shadeJoints(mesh) {
  if (!mesh.isSkinnedMesh) return;
  const surface = mesh.material;
  const skin = tissue.has(surface.name);
  if (!skin && surface.name !== 'Shirt') return;
  const { bones, boneInverses } = mesh.skeleton;
  const index = (name) => bones.findIndex((bone) => bone.name === name);
  const bind = (name) => boneInverses[index(name)].clone().invert();
  const origin = (name) => new T.Vector3().setFromMatrixPosition(bind(name));
  const pair = (name) =>
    `getBoneMatrix(position.x > 0.0 ? ${index(name + 'L')}.0 : ${index(name + 'R')}.0)`;
  const chest = index('chest');
  surface.customProgramCacheKey = () => 'joints-' + chest + '-' + skin;
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.shoulder = { value: origin('upperarmL') };
    shader.uniforms.wrist = { value: origin('handL') };
    shader.uniforms.wristAxis = { value: new T.Vector3().setFromMatrixColumn(bind('handL'), 1) };
    shader.uniforms.ankle = { value: origin('footL') };
    shader.vertexShader =
      'uniform vec3 shoulder, wrist, wristAxis, ankle;\n' +
      shader.vertexShader.replace(
        skinning,
        `${skinning}
      #if defined( USE_SKINNING ) && ! defined( FLAT_SHADED )
        vec3 p = (bindMatrix * vec4(transformed, 1.0)).xyz;
        vec3 mirrorSide = vec3(sign(position.x), 1.0, 1.0);
        vec3 rest = position * mirrorSide;
        vec3 sharedNormal = vec3(0.0);
        float weight = 0.0;
        if (abs(position.y - shoulder.y) < 0.18) {
          mat4 torso = getBoneMatrix(float(${chest}));
          vec3 local = transpose(mat3(torso)) * (p - torso[3].xyz);
          vec3 delta = vec3(abs(local.x), local.yz) - (shoulder - vec3(0.032, 0.017, 0.0));
          float range = length(delta * vec3(1.46, 1.0, 0.62));
          weight = 0.88 * (1.0 - smoothstep(0.078, 0.128, range));
          vec3 center = vec3(0.0, shoulder.y - 0.025, 0.0);
          vec3 slope = (local - center) * vec3(0.30, 1.0, 1.35);
          float base = local.y - shoulder.y;
          float collar = (1.0 - smoothstep(0.075, 0.118, length(local.xz)))
            * (1.0 - smoothstep(0.012, 0.042, abs(base - 0.071)));
          vec3 neck = vec3(local.x, 0.055 * (1.0 - smoothstep(0.050, 0.094, base)), local.z);
          sharedNormal = mat3(torso) * mix(slope, neck, collar);
          weight = max(weight, 0.9 * collar);
        }
        ${skin ? `
        else if (distance(rest, wrist) < 0.075) {
          mat4 hand = ${pair('hand')};
          vec3 d = p - (hand * vec4(mirrorSide * wrist, 1.0)).xyz;
          vec3 axis = normalize((mat3(hand) + mat3(${pair('forearm')})) * (mirrorSide * wristAxis));
          vec3 across = d - 0.95 * axis * dot(d, axis);
          vec3 depth = hand[2].xyz;
          sharedNormal = across + depth * dot(across, depth) * 0.50;
          weight = 0.90 * (1.0 - smoothstep(0.032, 0.053, length(d)));
        }
        else if (distance(rest, ankle) < 0.090) {
          mat4 shin = ${pair('shin')};
          vec3 d = transpose(mat3(shin)) * (p - shin[3].xyz) - mirrorSide * ankle;
          vec3 slope = vec3(d.x, 0.35 * (d.y + 0.018), 0.86 * d.z);
          sharedNormal = mat3(shin) * slope;
          weight = 0.92 * (1.0 - smoothstep(0.045, 0.073, length(d)));
        }` : ''}
        if (weight > 0.0 && dot(sharedNormal, sharedNormal) > 1e-10) {
          vec3 target = normalMatrix * mat3(bindMatrixInverse) * sharedNormal;
          vNormal = normalize(mix(vNormal, normalize(target), weight));
        }
      #endif`,
      );
  };
}

export function bindAnatomy(model, study) {
  const athlete = model.getObjectByName('Athlete');
  const body = athlete.children.filter((o) => !o.isBone && !equipment.test(o.name));
  const covered = model
    .getObjectByName('Dermis_Body')
    .children.find((part) => part.material.name === 'Covered');
  covered.material = model.getObjectByName('Dermis_ArmL').material;
  const parts = study.getObjectByName('Athlete').children.filter((o) => o.userData.layer);
  const palms = [];
  const bends = [];
  const bodyWeights = covered.morphTargetInfluences;
  const legMuscles = [];
  const soles = [];
  for (const root of body.filter((o) => o.name.startsWith('Outsole'))) {
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const ghost = mesh.material.clone();
      ghost.transparent = true;
      ghost.opacity = soleOpacity;
      ghost.depthWrite = false;
      soles.push({ root, mesh, original: mesh.material, ghost });
    });
  }
  let skeleton;
  for (const part of parts) {
    part.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return;
      const source = mesh.skeleton;
      skeleton ??= new T.Skeleton(
        source.bones.map((b) => {
          const joint = model.getObjectByName(b.name);
          if (!joint?.isBone) throw new Error('Missing athlete joint ' + b.name);
          return joint;
        }),
        source.boneInverses,
      );
      mesh.bind(skeleton, mesh.bindMatrix);
      shadeJoints(mesh);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const { elbowStep, hipStep = part.userData.attachmentStep } = part.userData;
      if (elbowStep || hipStep) {
        const side = part.name.at(-1);
        const joint = model.getObjectByName((hipStep ? 'thigh' : 'forearm') + side);
        bends.push({ mesh, joint, step: elbowStep || hipStep, hip: !!hipStep });
      }
      if (mesh.morphTargetDictionary?.HipFoldL !== undefined)
        mesh.morphTargetInfluences = bodyWeights;
      const { lengthKey, lengthStep } = part.userData;
      if (lengthKey)
        legMuscles.push({
          mesh,
          channel: covered.morphTargetDictionary[lengthKey],
          step: lengthStep,
        });
      if (mesh.morphTargetDictionary?.['Grip contact'] !== undefined) {
        palms.push([mesh, model.getObjectByName(mesh.name.split('_').at(-1))]);
      }
    });
  }
  const cavity = study.getObjectByName('Cavity');
  const pelvis = model.getObjectByName('pelvis');
  const shoulder = model.getObjectByName('neck');
  const up = new T.Vector3(),
    origin = new T.Vector3();
  const hips = ['L', 'R'].map((side) => ({
    joint: model.getObjectByName('thigh' + side),
    shin: model.getObjectByName('shin' + side),
    point: new T.Vector3(),
  }));
  const axis = new T.Vector3(),
    leg = new T.Vector3(),
    normal = new T.Vector3();
  const hipAngles = new Map();
  athlete.add(...parts);
  return {
    display(layer) {
      for (const obj of body)
        obj.visible = layer === 'Athlete' || (layer === 'Dermis' && !clothing.test(obj.name));
      covered.visible = layer === 'Dermis';
      for (const { root, mesh, original, ghost } of soles) {
        root.visible = true;
        mesh.material = layer === 'Athlete' ? original : ghost;
      }
      for (const part of parts) part.visible = visibleLayers[layer].includes(part.userData.layer);
    },
    sync() {
      for (const [mesh, palm] of palms)
        mesh.morphTargetInfluences[0] = palm.morphTargetInfluences[0];
      for (const { mesh, channel, step } of legMuscles) {
        const weights = mesh.morphTargetInfluences;
        const change = bodyWeights[channel] / step;
        const half = weights.length / 2;
        for (let i = 0; i < weights.length; i++) {
          const sample = i - half + (i >= half ? 1 : 0);
          weights[i] = Math.max(0, 1 - Math.abs(change - sample));
        }
      }
      shoulder.getWorldPosition(up).sub(pelvis.getWorldPosition(origin)).normalize();
      for (const { joint, point } of hips) joint.getWorldPosition(point);
      axis.subVectors(hips[0].point, hips[1].point).normalize();
      for (const { joint, shin, point } of hips) {
        shin.getWorldPosition(leg).sub(point).negate().normalize();
        hipAngles.set(joint, Math.atan2(normal.crossVectors(up, leg).dot(axis), up.dot(leg)));
      }
      for (const { mesh, joint, step, hip } of bends) {
        const weights = mesh.morphTargetInfluences;
        const angle = hip ? hipAngles.get(joint) : joint.rotation.x;
        const bend = T.MathUtils.clamp(angle / step, 0, weights.length);
        for (let i = 0; i < weights.length; i++)
          weights[i] = Math.max(0, 1 - Math.abs(bend - (i + 1)));
      }
      // Project gravity onto the front of the straight trunk in the push-up plane.
      cavity.morphTargetInfluences[0] = T.MathUtils.clamp(-up.z, 0, 1);
    },
  };
}
