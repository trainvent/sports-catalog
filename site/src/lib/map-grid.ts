import type { MovementProfile } from '../../../lib/model/movement.ts';
import { compareOrder, type MapSort } from './map-order.ts';
import type { MapNode } from './map-prototype.ts';

export const MAP_GRID = { step: 22, radius: 1, hitRadius: 24 } as const;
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

const layout = {
  innerRadius: 4, initialRadius: 12, growth: 2, sectorFill: 0.9,
  denseCount: 60, mediumCount: 20, stride: 2,
} as const;

type LayoutNode = Pick<MapNode, 'id' | 'pattern' | 'order' | 'kind'>;
function bearing(node: LayoutNode) {
  if (node.kind === 'Position') return node.id === 'position:high-plank' ? 'core' : 'mobility';
  if (!node.pattern) throw new Error('Missing movement pattern for ' + node.id);
  return node.pattern;
}

function cellsFor(pattern: Pattern, count: number) {
  const sector = 2 * Math.PI / clockwise.length;
  const angle = clockwise.indexOf(pattern) * sector;
  const cells: { x: number; y: number; distance: number }[] = [];
  let previous = 0;
  for (let radius: number = layout.initialRadius; cells.length < count; radius *= layout.growth) {
    for (let a = -radius; a <= radius; a++) {
      for (let b = -radius; b <= radius; b++) {
        if (count < layout.denseCount && (a + b) % layout.stride) continue;
        if (count < layout.mediumCount && a % layout.stride) continue;
        // A rotated square lattice keeps centres at least sqrt(5) grid steps apart across sectors.
        const x = layout.stride * a - b;
        const y = a + layout.stride * b;
        const distance = Math.hypot(x, y);
        if (distance < layout.innerRadius || distance <= previous || distance > radius) continue;
        const delta = Math.atan2(y, x / aspect) - angle;
        if (Math.cos(delta) < Math.cos(sector * layout.sectorFill / 2)) continue;
        cells.push({ x, y, distance });
      }
    }
    previous = radius;
  }
  return cells.sort((a, b) => a.distance - b.distance || a.y - b.y);
}

export function mapPoints(nodes: readonly LayoutNode[], sort: MapSort = 'specialisation') {
  const points = new Map<string, Point>();
  const groups = Object.groupBy(nodes, bearing);
  for (const pattern of clockwise) {
    const group = (groups[pattern] ?? []).sort((a, b) => compareOrder(a.order, b.order, sort)
      || a.id.localeCompare(b.id, 'en'));
    const cells = cellsFor(pattern, group.length);
    group.forEach(({ id }, index) => {
      const { x, y } = cells[index]!;
      points.set(id, { x: MAP_CENTER.x + x * MAP_GRID.step, y: MAP_CENTER.y + y * MAP_GRID.step });
    });
  }
  return points;
}

const margin = { x: 1.2, y: 1.15 };
export function mapViewBox(points: ReadonlyMap<string, Point>) {
  let width: number = MAP_GRID.step;
  let height: number = MAP_GRID.step;
  for (const point of points.values()) {
    width = Math.max(width, Math.abs(point.x - MAP_CENTER.x) + MAP_GRID.hitRadius);
    height = Math.max(height, Math.abs(point.y - MAP_CENTER.y) + MAP_GRID.hitRadius);
  }
  width *= margin.x;
  height *= margin.y;
  return [MAP_CENTER.x - width, MAP_CENTER.y - height, 2 * width, 2 * height].join(' ');
}
