export const MAP_GRID = { step: 22, radius: 1, hitRadius: 24 } as const;

type Cell = readonly [column: number, row: number];

const cells = new Map<string, Cell>([
  ['push-up', [17, 11]],
  ['mike-tyson-push-up', [8, 16]],
  ['pike-push-up', [8, 7]],
  ['pull-up', [29, 21]],
  ['scapular-pull-up', [19, 25]],
  ['inverted-row', [19, 17]],
  ['handstand-push-up', [29, 8]],
  ['wall-handstand', [23, 12]],
  ['handstand-walk', [17, 8]],
  ['inverted-ring-pike', [23, 4]],
  ['muscle-up', [12, 23]],
  ['muscle-up-transition', [5, 25]],
  ['dip', [5, 20]],
  ['pistol-squat', [20, 4]],
  ['bear-crawl', [13, 4]],
  ['squat', [19, 28]],
  ['fedb-bench-dips', [4, 28]],
  ['position:downward-dog', [35, 17]],
  ['position:high-plank', [31, 23]],
  ['position:tabletop', [24, 21]],
  ['position:childs-pose', [26, 13]],
  ['position:cobra', [31, 10]],
]);

const fallback = { columns: [7, 11, 15, 23, 27, 31, 35], row: 28, gap: 4 } as const;
const center = (index: number) => index * MAP_GRID.step + MAP_GRID.step / 2;

export function mapPoints(nodes: readonly { id: string }[]) {
  let extra = 0;
  return new Map(nodes.map(({ id }) => {
    let cell = cells.get(id);
    if (!cell) {
      cell = [
        fallback.columns[extra % fallback.columns.length]!,
        fallback.row + Math.floor(extra / fallback.columns.length) * fallback.gap,
      ];
      extra++;
    }
    return [id, { x: center(cell[0]), y: center(cell[1]) }] as const;
  }));
}
