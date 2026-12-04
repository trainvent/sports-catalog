/** Original, simplified anatomy chart. Shapes are drawn once for the left side and mirrored. */
export const BODY_VIEWBOX = '0 0 120 250';
const CENTRE = 120;
export const MIRROR_TRANSFORM = `matrix(-1 0 0 1 ${CENTRE} 0)`;

export type View = 'front' | 'back';
export interface Shape {
  d: string;
  mirrored?: boolean;
}
export interface RegionShape {
  region: string;
  shapes: Shape[];
}
type Point = [number, number];

/** Left half of the outline, from the top of the head down to the crotch. */
const OUTLINE_LEFT: Point[] = [
  [60, 4], [53, 5.5], [49, 11], [48, 19], [50, 27], [54, 33], [55, 38], [47, 41.5], [37, 44], [30, 47], [26.5, 53],
  [24.5, 62], [22.5, 74], [21, 86], [19.5, 98], [18.5, 110], [17.5, 118], [18, 126], [21.5, 130], [25.5, 127],
  [26.5, 119], [27.5, 108], [30, 94], [32.5, 80], [35, 67], [37.5, 62], [38, 72], [39.5, 86], [39, 100], [37.5, 112],
  [37.5, 126], [39, 146], [40.5, 166], [41, 182], [40.8, 198], [42.5, 216], [44, 230], [41.5, 238], [43, 241],
  [54, 241], [55.5, 234], [55, 220], [55.5, 200], [56.5, 180], [57.5, 160], [58.5, 140], [59.5, 128], [60, 124],
];

/** Closed Catmull-Rom curve through the points, as cubic Bézier segments. */
function smoothPath(points: Point[]): string {
  const at = (i: number) => points[(i + points.length) % points.length]!;
  const round = (n: number) => Math.round(n * 10) / 10;
  let d = `M${at(0).join(',')}`;
  for (let i = 0; i < points.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [round(p1[0] + (p2[0] - p0[0]) / 6), round(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [round(p2[0] - (p3[0] - p1[0]) / 6), round(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1.join(',')} ${c2.join(',')} ${p2.join(',')}`;
  }
  return `${d}Z`;
}

const outline = [...OUTLINE_LEFT, ...OUTLINE_LEFT.slice(1, -1).reverse().map(([x, y]): Point => [CENTRE - x, y])];
export const SILHOUETTE: Shape[] = [{ d: smoothPath(outline) }];

const one = (d: string): Shape[] => [{ d }];
const pair = (...paths: string[]): Shape[] => paths.flatMap((d) => [{ d }, { d, mirrored: true }]);
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 -${r},${r} h-${w - 2 * r} a${r},${r} 0 0 1 -${r},-${r} v-${h - 2 * r} a${r},${r} 0 0 1 ${r},-${r}Z`;

const SHOULDER = 'M37,44 C31,45 26,50 25.5,59 C28,62 33,60 36,55 C38,51 38,47 37,44 Z';
const UPPER_ARM = 'M25.5,62 C24,70 24,79 26,84 C29,84 32,78 33.5,66 C31,62 28,61 25.5,62 Z';
const FOREARM = 'M22.5,88 C20.5,98 20,108 20.5,116 C23,117 25,113 26,108 C28,99 30,92 30.5,86 C28,85 24.5,85 22.5,88 Z';
const OUTER_THIGH = 'M38.5,124 C38,140 40,158 42,170 C43.5,166 44,150 43,130 Z';

export const REGIONS: Record<View, RegionShape[]> = {
  front: [
    { region: 'neck', shapes: pair('M54,34 L59.2,34 L59.2,42 L48,43 Z') },
    { region: 'shoulders', shapes: pair(SHOULDER) },
    { region: 'chest', shapes: pair('M59.2,45 C52,42.5 42,43.5 37.5,49 C36,58 39,65.5 47.5,67 C54.5,67.5 59.2,64 59.2,58 Z') },
    { region: 'biceps', shapes: pair(UPPER_ARM) },
    { region: 'forearms', shapes: pair(FOREARM) },
    { region: 'abs', shapes: pair(...[0, 1, 2].map((i) => box(50.5, 68 + i * 13, 9, 12, 3)), 'M38.5,68 C39.5,80 40,92 39.5,104 C42,108 47,108 48.5,104 L49,70 C46,68 41,67 38.5,68 Z') },
    { region: 'outer-thigh', shapes: pair(OUTER_THIGH) },
    { region: 'quads', shapes: pair('M43.5,118 C42.5,135 44,160 47,174 C51,176 55,170 56,160 C56.5,148 55,132 51,120 Z') },
    { region: 'inner-thigh', shapes: pair('M53.5,124 C56,132 57.5,142 58.5,150 C59.5,140 59.6,130 59.2,124 C57.5,122 55,122 53.5,124 Z') },
    { region: 'calves', shapes: pair('M43,186 C42,196 43,210 46,216 C49,214 53,204 54,190 C51,184 46,183 43,186 Z') },
  ],
  back: [
    { region: 'neck', shapes: pair('M55,33 L59.2,33 L59.2,37 C57.5,37 56,36 55,33 Z') },
    { region: 'shoulders', shapes: pair(SHOULDER) },
    { region: 'upper-back', shapes: one('M60,38 C55,42 46,42.5 39,45 C43,50 49,55 53,62 C56,67 58,71 60,74 C62,71 64,67 67,62 C71,55 77,50 81,45 C74,42.5 65,42 60,38 Z') },
    { region: 'lats', shapes: pair('M38.5,56 C38.5,66 39.5,80 42,92 C46.5,93 51,86 54,76 L56,68 C52,62 45,58 38.5,56 Z') },
    { region: 'triceps', shapes: pair(UPPER_ARM) },
    { region: 'forearms', shapes: pair(FOREARM) },
    { region: 'lower-back', shapes: one('M50,97 C53,90 56,84.5 60,80 C64,84.5 67,90 70,97 L70,104 C67,108.5 53,108.5 50,104 Z') },
    { region: 'glutes', shapes: pair('M59.2,110 C52,107 42,109 39,117 C38,127 44,133 52,133 C57,133 59.2,129 59.2,123 Z') },
    { region: 'outer-thigh', shapes: pair(OUTER_THIGH) },
    { region: 'hamstrings', shapes: pair('M44,136 C43,151 45,166 47.5,176 C51.5,177 55,170 56,160 C57,149 56,140 54,136 C51,134.5 47,134.5 44,136 Z') },
    { region: 'calves', shapes: pair('M42.5,184 C41,194 42,208 45.5,216 C49,215 54,206 54.5,192 C52,184 46,182 42.5,184 Z') },
  ],
};
