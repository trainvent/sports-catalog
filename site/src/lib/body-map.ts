/** Original, simplified body outline. Shapes are drawn once for the left side and mirrored. */
export const BODY_VIEWBOX = '0 0 120 250';
const CENTRE = 120;

export type View = 'front' | 'back';
type Shape = { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number } | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number };
export interface RegionShape {
  region: string;
  shapes: Shape[];
}

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ kind: 'ellipse', cx, cy, rx, ry });
const r = (x: number, y: number, w: number, h: number, radius = 4): Shape => ({ kind: 'rect', x, y, w, h, r: radius });
const mirror = (shape: Shape): Shape =>
  shape.kind === 'ellipse' ? { ...shape, cx: CENTRE - shape.cx } : { ...shape, x: CENTRE - shape.x - shape.w };
const pair = (...shapes: Shape[]) => [...shapes, ...shapes.map(mirror)];

export const SILHOUETTE: Shape[] = [
  e(60, 18, 12, 14),
  r(53, 30, 14, 12, 3),
  r(36, 42, 48, 72, 14),
  ...pair(r(24, 46, 14, 34, 7), r(20, 78, 13, 40, 6), e(26, 124, 6, 7)),
  ...pair(r(39, 104, 20, 64, 9), r(41, 166, 16, 64, 7), e(48, 236, 9, 5)),
];

export const REGIONS: Record<View, RegionShape[]> = {
  front: [
    { region: 'neck', shapes: [r(54, 32, 12, 10, 3)] },
    { region: 'shoulders', shapes: pair(e(36, 52, 9, 8)) },
    { region: 'chest', shapes: pair(r(43, 46, 16, 20, 6)) },
    { region: 'biceps', shapes: pair(e(31, 68, 5, 11)) },
    { region: 'forearms', shapes: pair(e(26, 98, 5, 15)) },
    { region: 'abs', shapes: [r(48, 68, 24, 40, 6)] },
    { region: 'outer-thigh', shapes: pair(e(42, 136, 3, 18)) },
    { region: 'quads', shapes: pair(e(50, 138, 5.5, 24)) },
    { region: 'inner-thigh', shapes: pair(e(57, 128, 2.2, 12)) },
    { region: 'calves', shapes: pair(e(48, 196, 5, 18)) },
  ],
  back: [
    { region: 'neck', shapes: [r(54, 32, 12, 10, 3)] },
    { region: 'shoulders', shapes: pair(e(36, 52, 9, 8)) },
    { region: 'upper-back', shapes: [r(45, 44, 30, 20, 8)] },
    { region: 'lats', shapes: pair(r(41, 64, 16, 26, 7)) },
    { region: 'triceps', shapes: pair(e(31, 68, 5, 11)) },
    { region: 'forearms', shapes: pair(e(26, 98, 5, 15)) },
    { region: 'lower-back', shapes: [r(50, 90, 20, 16, 5)] },
    { region: 'glutes', shapes: pair(e(51, 116, 9, 9)) },
    { region: 'outer-thigh', shapes: pair(e(42, 142, 3, 16)) },
    { region: 'hamstrings', shapes: pair(e(51, 148, 6.5, 20)) },
    { region: 'calves', shapes: pair(e(48, 192, 6, 18)) },
  ],
};
