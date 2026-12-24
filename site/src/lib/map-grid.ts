import type { MovementProfile } from '../../../lib/model/movement.ts';

export const MAP_GRID = { step: 22, radius: 1, hitRadius: 24 } as const;

type Cell = readonly [column: number, row: number];
type Pattern = MovementProfile['primary'];
const center = (index: number) => index * MAP_GRID.step + MAP_GRID.step / 2;
export const MAP_CENTER = { x: center(21), y: center(15) };

const clockwise: readonly Pattern[] = [
  'push', 'mobility', 'lunge', 'squat', 'hinge', 'carry',
  'pull', 'isolation', 'locomotion', 'core', 'rotation', 'balance',
];
const aspect = 3 / 2;
const guideStart = MAP_GRID.step * 1.5;

export const directions = clockwise.map((pattern, index) => {
  const angle = index * Math.PI * 2 / clockwise.length;
  const x = aspect * Math.cos(angle);
  const y = Math.sin(angle);
  const length = Math.hypot(x, y);
  const dx = x / length;
  const dy = y / length;
  return { pattern, dx, dy, start: { x: MAP_CENTER.x + guideStart * dx, y: MAP_CENTER.y + guideStart * dy } };
});

type Point = { x: number; y: number };
type Frame = { left: number; top: number; right: number; bottom: number };

// Keep all compass bearings distinct even when the map centre is dragged out of view.
const compassInset = { x: 110, y: 130 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
export function directionLabel(center: Point, { dx, dy }: typeof directions[number], frame: Frame) {
  const insetX = Math.min(compassInset.x, (frame.right - frame.left) / 2);
  const insetY = Math.min(compassInset.y, (frame.bottom - frame.top) / 2);
  const x = clamp(center.x, frame.left + insetX, frame.right - insetX);
  const y = clamp(center.y, frame.top + insetY, frame.bottom - insetY);
  const distance = Math.min(
    dx === 0 ? Infinity : ((dx > 0 ? frame.right : frame.left) - x) / dx,
    dy === 0 ? Infinity : ((dy > 0 ? frame.bottom : frame.top) - y) / dy,
  );
  return { x: x + dx * distance, y: y + dy * distance };
}

export const additionalBasics = new Map<string, Cell>([
  ['fedb-arm-circles', [4, 2]],
  ['lunge', [3, 4]],
  ['glute-bridge', [-3, 4]],
  ['fedb-farmers-walk', [-8, 4]],
  ['biceps-curl', [-7, -4]],
  ['russian-twist', [3, -4]],
]);

// Within each pattern, move from familiar standards to specialised exercises.
// Difficulty only breaks ties between similarly specialised exercises (ADR 0007).
const offsets = new Map<string, Cell>([
  ...additionalBasics,
  ['push-up', [5, 0]],
  ['dip', [8, -1]],
  ['fedb-bench-dips', [11, 1]],
  ['pike-push-up', [12, -1]],
  ['handstand-push-up', [16, -2]],
  ['mike-tyson-push-up', [17, 1]],
  ['pull-up', [-5, 0]],
  ['inverted-row', [-8, -1]],
  ['scapular-pull-up', [-10, 1]],
  ['muscle-up', [-12, 0]],
  ['muscle-up-transition', [-16, -2]],
  ['squat', [0, 4]],
  ['pistol-squat', [0, 9]],
  ['bear-crawl', [-3, -4]],
  ['handstand-walk', [-7, -8]],
  ['inverted-ring-pike', [0, -9]],
  ['wall-handstand', [11, -5]],
  ['position:high-plank', [0, -4]],
  ['position:tabletop', [7, 3]],
  ['position:childs-pose', [9, 4]],
  ['position:downward-dog', [12, 4]],
  ['position:cobra', [13, 6]],
]);

const fallback = { column: -15, row: 13, gap: 4 } as const;

export function mapPoints(nodes: readonly { id: string }[]) {
  let extra = 0;
  return new Map(nodes.map(({ id }) => {
    const [x, y] = offsets.get(id) ?? [fallback.column + extra++ * fallback.gap, fallback.row];
    return [id, { x: MAP_CENTER.x + x * MAP_GRID.step, y: MAP_CENTER.y + y * MAP_GRID.step }] as const;
  }));
}
