import * as T from 'three';
import { kneeContact } from './squat-knee.js';
import { barInHand } from './contacts.js';

const steel = 0x9eb5b6,
  frame = 0x33394c,
  rubber = 0x242738,
  trim = 0xe7783b,
  pad = 0x414862;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const across = V(1),
  up = V(0, 1),
  along = V(0, 0, 1);
const splitHeight = 0.32,
  beltHeight = 0.36,
  plateRadius = 0.183;
const shaft = 0.015,
  rackWidth = 0.553;
const boxWidth = 0.48;
const seatDepth = 0.352;
const stepDepth = 0.44;
const heelClearance = 0.118;
const signs = [-1, 1];

function part(parent, geometry, color, point) {
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color, roughness: color === steel ? 0.36 : 0.72 }),
  );
  mesh.position.copy(point);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function block(parent, x, y, z, w, h, d, color = frame) {
  return part(parent, new T.BoxGeometry(w, h, d), color, V(x, y, z));
}
function rod(parent, point, axis, length, radius, color = steel) {
  const mesh = part(parent, new T.CylinderGeometry(radius, radius, length, 32), color, point);
  mesh.quaternion.setFromUnitVectors(up, axis);
  return mesh;
}
function tether(parent, color, radius) {
  const line = rod(parent, V(), up, 1, radius, color);
  return (a, b) => {
    const delta = b.clone().sub(a);
    line.scale.y = delta.length();
    line.position.lerpVectors(a, b, 0.5);
    line.quaternion.setFromUnitVectors(up, delta.normalize());
  };
}
function box(parent, height, z, depth, x = 0) {
  const rim = 0.002;
  const top = 0.034;
  const stripe = 0.008;
  block(parent, x, (height - top) / 2, z, boxWidth - rim, height - top, depth - rim);
  block(parent, x, height - top / 2, z, boxWidth + rim, top, depth + rim, pad);
  block(parent, x, height - top - stripe, z, boxWidth, stripe, depth, trim);
}
function bench(parent, x, z, y, w, d) {
  block(parent, x, y - 0.034, z, w, 0.068, d, pad);
  block(parent, x, y - 0.073, z, w - 0.015, 0.01, d - 0.012, trim);
  for (const sign of signs) {
    const leg = x + sign * w * 0.36;
    block(parent, leg, (y - 0.06) / 2, z, 0.052, y - 0.06, 0.052);
    block(parent, leg, 0.015, z, 0.072, 0.03, d, rubber);
  }
}
function rack(parent, smith, z) {
  for (const sign of signs) {
    const x = sign * rackWidth;
    block(parent, x, 0.023, z, 0.09, 0.046, 0.86);
    block(parent, x, 0.98, z + 0.125, 0.055, 1.96, 0.055);
    if (smith) {
      rod(parent, V(x, 0.97, z), up, 1.92, 0.017);
      block(parent, x, 1.92, z + 0.052, 0.06, 0.04, 0.175);
    } else {
      block(parent, x, 1.398, z + 0.045, 0.05, 0.052, 0.175);
      block(parent, x, 1.426, z - 0.027, 0.05, 0.046, 0.03, trim);
    }
    for (let i = 0; i < 13; i++)
      rod(parent, V(x, 0.72 + i * 0.077, z + 0.097), along, 0.003, 0.009, rubber);
  }
  block(parent, 0, 1.94, z + 0.125, 2 * rackWidth, 0.045, 0.05);
}
function weight(parent, axis, short, smith = false) {
  const load = new T.Group();
  parent.add(load);
  const half = short ? 0.157 : 0.966;
  rod(load, V(), axis, 2 * half, shaft);
  const radius = short ? 0.081 : plateRadius,
    thickness = short ? 0.047 : 0.061;
  for (const sign of signs) {
    const end = sign * (short ? 0.116 : 0.742);
    const disc = (distance, width, r, color) =>
      rod(load, axis.clone().multiplyScalar(distance), axis, width, r, color);
    if (!short) {
      disc(sign * 0.81, 0.31, 0.023, steel);
      disc(sign * 0.672, 0.032, 0.044, rubber);
      for (const grip of [0.26, 0.4]) disc(sign * grip, 0.11, shaft + 0.0007, pad);
    }
    disc(end, thickness, radius, rubber);
    disc(end, thickness * 0.74, radius + 0.001, frame);
    disc(end + sign * thickness * 0.46, 0.006, radius * 0.97, trim);
    disc(end + sign * thickness * 0.53, 0.006, radius * 0.86, rubber);
    disc(end + sign * thickness * 0.6, 0.014, radius * 0.34, steel);
    if (smith) rod(load, V(sign * rackWidth), up, 0.113, 0.036, trim);
  }
  return load;
}
function bell(parent, goblet, side = 0) {
  const load = new T.Group();
  parent.add(load);
  // Offset the bell to the outside of the forearm while keeping the handle in the palm.
  if (side) load.rotation.z = (side * Math.PI) / 4;
  const radius = goblet ? 0.093 : 0.078;
  const body = part(load, new T.SphereGeometry(radius, 32, 20), frame, V(0, -0.141));
  body.scale.y = 0.93;
  rod(load, V(0, -0.207), up, 0.018, radius * 0.59, rubber);
  rod(load, V(0, -0.081), up, 0.009, radius * 0.7, trim);
  const width = goblet ? 0.072 : 0.064;
  rod(load, V(), across, 2 * width + 0.025, shaft, rubber);
  for (const s of signs) rod(load, V(s * width, -0.05), up, 0.101, shaft, rubber);
  return load;
}

// The supporting surfaces stay in world space. Only the handles follow the rig.
export function squatGear(scene, { model, mixer, duration }, settings) {
  const root = new T.Group();
  const updates = [];
  const { side, load, position, rear, support, target } = settings;
  const lead = side === 'left' ? 'L' : 'R',
    trail = lead === 'L' ? 'R' : 'L';
  const bone = (name) => model.getObjectByName(name);
  const point = (name) => bone(name).getWorldPosition(V());
  const grip = (s) => bone('hand' + s).localToWorld(barInHand.clone());
  const middle = () => grip('L').lerp(grip('R'), 0.5);
  const follow = (item, locate) => updates.push(() => item.position.copy(locate()));
  const previousTime = mixer.time;
  mixer.setTime(0);
  model.updateMatrixWorld(true);
  if (settings.form === 'step-up') {
    const floor = point('foot' + trail).y;
    mixer.setTime(duration / 2);
    model.updateMatrixWorld(true);
    const ankle = point('foot' + lead);
    const x = settings.finish === 'both' ? (ankle.x + point('foot' + trail).x) / 2 : ankle.x;
    box(root, ankle.y - floor, ankle.z + heelClearance - stepDepth / 2, stepDepth, x);
  }
  if (rear === 'bench') bench(root, 0, 0.84, splitHeight, 0.82, 0.268);
  if (rear === 'strap') {
    const foot = point('foot' + trail);
    const z = foot.z + 0.07;
    const cradle = new T.Group();
    root.add(cradle);
    block(cradle, 0, -0.005, 0, 0.148, 0.012, 0.077, trim);
    const anchor = V(foot.x, 2.095, z + 0.119);
    rod(root, anchor, across, 0.49, 0.018);
    block(root, foot.x + 0.24, anchor.y / 2, anchor.z, 0.04, anchor.y, 0.04);
    block(root, foot.x + 0.24, 0.02, anchor.z, 0.32, 0.04, 0.42);
    const straps = signs.map((sign) => {
      const start = V(sign * 0.072, 0.205);
      block(cradle, start.x, 0.103, 0, 0.009, 0.21, 0.065, rubber);
      block(cradle, start.x, start.y, 0, 0.02, 0.04, 0.05, trim);
      const strap = tether(root, frame, 0.01);
      return () => strap(start.clone().add(cradle.position), anchor);
    });
    updates.push(() => {
      cradle.position.set(foot.x, splitHeight, point('foot' + trail).z + 0.07);
      for (const update of straps) update();
    });
  }
  if (support === 'hand') {
    const { x, z } = grip(lead);
    rod(root, V(x, 0.825, z), up, 1.65, shaft);
    rod(root, V(x, 1.63, z), up, 0.047, 0.019, trim);
    rod(root, V(x, 0.012, z), up, 0.024, 0.116, frame);
  }
  if (load === 'belt') {
    for (const s of ['L', 'R']) bench(root, point('foot' + s).x, 0, beltHeight, 0.221, 0.55);
  }
  if (load === 'barbell' || load === 'smith') {
    const smith = load === 'smith';
    if (smith || settings.rack === 'rack') rack(root, smith, smith ? middle().z : 0.316);
    const bar = weight(root, across, false, smith);
    follow(
      bar,
      position === 'zercher'
        ? () =>
            point('forearmL')
              .lerp(point('forearmR'), 0.5)
              .add(V(0, 0.071, -0.005))
        : middle,
    );
  }
  if (load === 'dumbbell') {
    if (position === 'low') follow(weight(root, across, true), middle);
    else for (const s of ['L', 'R']) follow(weight(root, along, true), () => grip(s));
  }
  if (load === 'kettlebell') {
    if (position === 'goblet') follow(bell(root, true), middle);
    else
      for (const s of position === 'overhead' ? [lead] : ['L', 'R'])
        follow(bell(root, false, Math.sign(grip(s).x)), () => grip(s));
  }
  if (load === 'plate') {
    const plate = new T.Group();
    root.add(plate);
    rod(plate, V(), along, 0.031, 0.136, frame);
    rod(plate, V(), along, 0.034, 0.119, rubber);
    rod(plate, V(), along, 0.037, 0.045, trim);
    rod(plate, V(), along, 0.04, 0.024, steel);
    follow(plate, middle);
  }
  if (load === 'band') {
    for (const s of ['L', 'R']) {
      const foot = point('foot' + s);
      const sign = Math.sign(foot.x);
      const base = V(foot.x + sign * 0.081, 0.008, -0.047);
      block(root, foot.x, 0.006, base.z, 0.17, 0.012, 0.028, trim);
      const strap = tether(root, trim, 0.009);
      const handle = rod(root, V(), across, 0.133, shaft, rubber);
      updates.push(() => {
        handle.position.copy(grip(s));
        strap(base, handle.position.clone().add(V(sign * 0.056)));
      });
    }
  }
  if (target !== 'none') {
    mixer.setTime(duration / 2);
    model.updateMatrixWorld(true);
    const seat = new T.Box3().setFromObject(bone('Shorts_Hip'), true);
    const y = seat.min.y;
    const z = point('pelvis').z + 0.095;
    if (target === 'bench') bench(root, 0, z, y, 0.78, 0.31);
    else box(root, y, z, seatDepth);
  }
  let knee;
  if (settings.form === 'shrimp') {
    mixer.setTime(duration / 2);
    model.updateMatrixWorld(true);
    knee = kneeContact(model, trail);
    updates.push(knee.sync);
  }
  mixer.setTime(previousTime);
  model.updateMatrixWorld(true);
  return equipment(scene, root, updates, knee);
}
function equipment(scene, root, updates, knee, collars = []) {
  scene.add(root);
  return {
    root,
    sync() {
      for (const update of updates) update();
    },
    dispose() {
      knee?.dispose();
      for (const collar of collars) collar.visible = true;
      root.removeFromParent();
      root.traverse((mesh) => {
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
      });
    },
  };
}

const railHeight = 1.28,
  railHalfWidth = 0.267;
const rowHeight = 1.035,
  rowDepth = 1.286;
const lowBar = 0.81,
  suspensionHeight = 2.45;
const benchHeight = 0.44,
  heelDepth = -0.995;
const pressHeight = 0.105,
  pressDepth = -1.235;
const ballRadius = 0.265;

function station(root, height, depth, parallel = false) {
  const width = parallel ? railHalfWidth : rackWidth;
  for (const sign of signs) {
    const x = sign * width;
    block(root, x, 0.02, depth, 0.064, 0.04, 0.81, rubber);
    for (const offset of parallel ? [-0.31, 0.31] : [0]) {
      block(root, x, height / 2, depth + offset, 0.047, height, 0.047);
      block(root, x, height - 0.065, depth + offset, 0.05, 0.021, 0.05, trim);
    }
    if (parallel) rod(root, V(x, height, depth), along, 0.72, shaft);
  }
  if (!parallel) rod(root, V(0, height, depth), across, 2 * width + 0.07, shaft);
}

function suspendedGrips(root, row) {
  const depth = row ? rowDepth : pressDepth;
  const height = row ? rowHeight : pressHeight;
  const axis = row ? along : across;
  station(root, suspensionHeight, depth);
  for (const sign of signs) {
    const grip = V(sign * (row ? 0.325 : 0.245), height, depth);
    const loop = grip.clone().addScaledVector(up, 0.22);
    rod(root, grip, axis, 0.177, shaft, rubber);
    for (const end of signs)
      tether(root, frame, 0.006)(grip.clone().addScaledVector(axis, end * 0.084), loop);
    block(root, loop.x, loop.y, depth, 0.032, 0.048, 0.021, trim);
    block(
      root,
      loop.x,
      (suspensionHeight + loop.y) / 2,
      depth,
      0.023,
      suspensionHeight - loop.y,
      0.008,
      rubber,
    );
  }
}

export function drillGear(scene, { model }, id) {
  const root = new T.Group();
  const updates = [];
  const point = (name) => model.getObjectByName(name).getWorldPosition(V());
  const center = (key) => point(key + 'L').lerp(point(key + 'R'), 0.5);
  if (/^Dip(Lean|Belt|Bar)?$/.test(id)) station(root, railHeight, 0, id !== 'DipBar');
  else if (id === 'TransitionFeet') station(root, lowBar, 0);
  else if (id === 'RowBar') station(root, rowHeight, rowDepth);
  else if (id === 'RowStraps' || id === 'StrapPress') suspendedGrips(root, id === 'RowStraps');
  else if (id === 'BellPress') {
    for (const sign of signs) {
      const load = bell(root, false);
      load.scale.set(1, pressHeight / 0.216, 0.78);
      load.position.set(sign * 0.245, pressHeight, pressDepth);
    }
  } else if (id === 'DeclineBall') {
    part(root, new T.SphereGeometry(ballRadius, 48, 32), pad, V(0, ballRadius, 0));
  } else if (id === 'DeclineBench') bench(root, 0, 0, benchHeight, 0.84, 0.34);
  else if (id.startsWith('BenchDip')) {
    bench(root, 0, 0.117, benchHeight, 0.87, 0.32);
    if (id === 'BenchDipPlate') bench(root, 0, heelDepth, benchHeight, 0.87, 0.32);
  } else if (id !== 'SissyPlate') return;
  if (id === 'SissyPlate' || id === 'BenchDipPlate') {
    const disc = new T.Group();
    root.add(disc);
    rod(disc, V(), up, 0.038, 0.143, rubber);
    rod(disc, V(), up, 0.024, 0.145, trim);
    rod(disc, V(), up, 0.04, 0.031, steel);
    updates.push(() => {
      if (id === 'SissyPlate') {
        const grip = (s) => model.getObjectByName('hand' + s).localToWorld(barInHand.clone());
        disc.position.copy(grip('L')).lerp(grip('R'), 0.5);
        const spine = center('upperarm').sub(center('thigh')).normalize();
        disc.quaternion.setFromUnitVectors(up, spine.cross(across));
      } else {
        const hip = center('thigh'),
          knee = center('shin');
        const normal = across.clone().cross(knee.clone().sub(hip)).normalize();
        disc.position.copy(hip).lerp(knee, 0.55).addScaledVector(normal, 0.113);
        disc.quaternion.setFromUnitVectors(up, normal);
      }
    });
  }
  // The rig shares the grip control with the two high-bar collars.
  const collars = ['L', 'R']
    .map((side) => model.getObjectByName('Prop_Collar' + side))
    .filter(Boolean);
  for (const collar of collars) collar.visible = false;
  return equipment(scene, root, updates, undefined, collars);
}
