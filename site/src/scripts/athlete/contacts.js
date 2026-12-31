import * as T from 'three';

const fps = 30;
export const barInHand = new T.Vector3(0, 0.071, -0.0378);
const plankPhase = 1 / 3;
const tips = ['handL', 'handR', 'footL', 'footR'];
const position = (bone) => bone.getWorldPosition(new T.Vector3());
const orientation = (bone) => bone.getWorldQuaternion(new T.Quaternion());
const setOrientation = (bone, world) =>
  bone.quaternion.copy(orientation(bone.parent).invert().multiply(world));

function aim(bone, child, target) {
  const origin = position(bone);
  const from = position(child).sub(origin).normalize();
  const to = target.clone().sub(origin).normalize();
  const delta = new T.Quaternion().setFromUnitVectors(from, to);
  setOrientation(bone, delta.multiply(orientation(bone)));
}

// Local rotation interpolation makes a planted wrist or ankle travel in an arc.
// Recover the bend in the animated limb plane while keeping both bone lengths.
function plant(tip, target, rotation) {
  const lower = tip.parent,
    upper = lower.parent;
  const root = position(upper);
  const bend = position(lower);
  const length = root.distanceTo(bend),
    lowerLength = bend.distanceTo(position(tip));
  const axis = target.clone().sub(root);
  const reach = Math.min(axis.length(), length + lowerLength);
  axis.normalize();
  const along = (length ** 2 - lowerLength ** 2 + reach ** 2) / (2 * reach);
  const normal = bend.sub(root);
  normal.addScaledVector(axis, -normal.dot(axis)).normalize();
  const joint = root
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(normal, Math.sqrt(Math.max(0, length ** 2 - along ** 2)));
  aim(upper, lower, joint);
  aim(lower, tip, target);
  setOrientation(tip, rotation);
}

export function contactInterpolator({ model, mixer, physics }, clip) {
  if (/^(Walk|BearCrawl)/.test(clip.name)) {
    const pelvis = model.getObjectByName('pelvis');
    const track = clip.tracks.find((track) => track.name === 'pelvis.position');
    const depth = track.createInterpolant();
    const stride = track.values[2] - track.values.at(-1);
    return (phase) => {
      pelvis.position.z = depth.evaluate(phase * clip.duration)[2] + stride * (phase - 0.5);
    };
  }
  const turnover = /^(MuscleUp|Transition|Row|Dip|ChinClose|RingPike)/.test(clip.name);
  const jump = turnover && clip.name.includes('Jump');
  const hands = turnover || clip.name === 'Plyometric' || clip.name.startsWith('PullUp');
  const rock = clip.name === 'Rocking';
  const forces = clip.name === 'Burpee' && physics;
  const stepUp = clip.name.startsWith('StepUp');
  if (clip.name.includes('Squat')) {
    if (clip.name.includes('Jump')) return;
    mixer.setTime(0);
    const unilateral = /^(Pistol|Shrimp|SplitSquat(?!Side))/.test(clip.name);
    const feet = tips
      .slice(2)
      .filter((name) => !unilateral || clip.name.endsWith(name.at(-1)))
      .map((name) => {
        const foot = model.getObjectByName(name);
        return { foot, point: position(foot), rotation: orientation(foot) };
      });
    return () => {
      for (const { foot, point, rotation } of feet) plant(foot, point, rotation);
    };
  }
  if (!hands && !rock && !forces && !stepUp) return;
  const targets = stepUp ? tips.slice(2) : jump || rock || forces ? tips : tips.slice(0, 2);
  const bones = targets.map((name) => model.getObjectByName(name));
  const count = forces ? forces.length : Math.round(clip.duration * fps) + 1;
  const pelvis = model.getObjectByName('pelvis');
  const shoulder = bones[0].parent.parent;
  const frames = Array.from({ length: count }, (_, i) => {
    mixer.setTime((clip.duration * i) / (count - 1));
    return bones.map((bone, index) => {
      const point = position(bone);
      const rotation = orientation(bone);
      // The grip stays fixed on the bar and travels with the ring during a turnover.
      if (turnover && index < 2) point.add(barInHand.clone().applyQuaternion(rotation));
      return { point, rotation };
    });
  });
  // Only the sagittal radius is shared by the two arms. Moving the root
  // along that arc avoids a small elbow bend between two straight-arm poses.
  const radius = () => position(shoulder).sub(frames[0][0].point).setX(0);
  const reach = rock ? radius().length() : 0;
  const toe = rock && model.getObjectByName('toe1_1L');
  const plantedToe = rock && position(toe);
  return (phase) => {
    const time = phase * (frames.length - 1);
    const i = Math.floor(time);
    const t = time - i;
    if (!t) return;
    if (rock && phase < plankPhase) {
      const arm = radius();
      pelvis.position.addScaledVector(arm, reach / arm.length() - 1);
    } else if (rock) {
      pelvis.position.add(plantedToe.clone().sub(position(toe)));
    }
    bones.forEach((tip, index) => {
      if (rock && phase >= plankPhase && index >= 2) return;
      const load = index < 2 ? 6 : 3;
      if (forces && (forces[i][load] <= 0 || forces[i + 1][load] <= 0)) return;
      const start = frames[i][index],
        end = frames[i + 1][index];
      const rotation = start.rotation.clone().slerp(end.rotation, t);
      const target = start.point.clone().lerp(end.point, t);
      if (turnover && index < 2) target.sub(barInHand.clone().applyQuaternion(rotation));
      plant(tip, target, rotation);
    });
  };
}
