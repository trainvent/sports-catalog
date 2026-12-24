import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { buildExport } from '../lib/export/build.ts';
import { releasedIds } from '../lib/export/releases.ts';
import { loadCatalog } from '../lib/model/load.ts';
import { checkRetainedIds, validateCatalog } from '../lib/model/validate.ts';
import { siteData } from '../site/src/lib/catalog.ts';
import { movementLabels, movementProfile } from '../lib/model/movement.ts';
import { directionLabel, directions, MAP_CENTER, mapPoints, MAP_GRID } from '../site/src/lib/map-grid.ts';
import { mapPrototype } from '../site/src/lib/map-prototype.ts';

const base = await loadCatalog();

it('exports five reusable positions without changing the existing exercise identities', () => {
  expect(base.positions.map((position) => position.id)).toEqual(['childs-pose', 'cobra', 'downward-dog', 'high-plank', 'tabletop']);
  const output = buildExport(base, '0.4.0');
  expect(JSON.parse(output.catalog).positions).toEqual(base.positions);
  expect(JSON.parse(output.files.get('positions.json')!).positions).toEqual(base.positions);
  for (const position of base.positions) {
    expect(JSON.parse(output.files.get(`positions/${position.id}.json`)!).position).toEqual(position);
    expect(position.name.de).toBeUndefined();
  }
  expect(base.variants.find((variant) => variant.id === 'fedb-plank')!.instructions!.en[0]).toContain('forearms');
  expect(base.exercises.find((exercise) => exercise.id === 'fedb-childs-pose')!.status).toBe('active');
});

it('derives map positions from native records and isolates their identities and categories', async () => {
  const data = await siteData();
  const graph = mapPrototype(data, 'en');
  const nodes = graph.nodes.filter((node) => node.kind === 'Position');
  expect(nodes.map((node) => node.id)).toEqual(base.positions.map((position) => `position:${position.id}`));
  expect(nodes.every((node) => node.categories.includes('yoga') && !node.href && node.variants.length === 0)).toBe(true);
  expect(graph.nodes.some((node) => node.id.startsWith('sketch:'))).toBe(false);
  expect(graph.edges).toContainEqual({ from: 'mike-tyson-push-up', to: 'position:downward-dog', label: 'Moves toward' });
  expect(graph.nodes.find((node) => node.id === 'mike-tyson-push-up')!.categories).toEqual(['calisthenics']);
  const changed = structuredClone(data.catalog);
  changed.positions.find((position) => position.id === 'tabletop')!.name.en = 'Edited tabletop';
  changed.positions.find((position) => position.id === 'downward-dog')!.status = 'deprecated';
  const updated = mapPrototype({ ...data, catalog: changed }, 'en');
  expect(updated.nodes.find((node) => node.id === 'position:tabletop')!.name).toBe('Edited tabletop');
  expect(updated.edges.some((edge) => edge.to === 'position:downward-dog')).toBe(false);
});

it('centers map nodes on the dot grid with separate hit areas', async () => {
  const { nodes } = mapPrototype(await siteData(), 'en');
  const points = mapPoints([...nodes, { id: 'new-exercise' }]);
  const entries = [...points];
  for (const [index, [id, point]] of entries.entries()) {
    expect(point.x % MAP_GRID.step, id).toBe(MAP_GRID.step / 2);
    expect(point.y % MAP_GRID.step, id).toBe(MAP_GRID.step / 2);
    for (const [other, target] of entries.slice(index + 1)) {
      expect(Math.hypot(point.x - target.x, point.y - target.y), `${id} and ${other}`).toBeGreaterThanOrEqual(2 * MAP_GRID.hitRadius);
    }
  }
});

it('shows every pattern once and places exercises in their primary direction', async () => {
  expect(directions.map(d => d.pattern).sort()).toEqual(Object.keys(movementLabels).sort());
  const { nodes } = mapPrototype(await siteData(), 'en');
  const points = mapPoints(nodes);
  const vector = ({ x, y }: typeof MAP_CENTER) => [(x - MAP_CENTER.x) / 3, (y - MAP_CENTER.y) / 2] as const;
  const exercises = nodes.filter(n => n.kind === 'Exercise');
  expect(new Set(exercises.map(node => node.pattern))).toEqual(new Set(Object.keys(movementLabels)));
  expect(exercises.filter(node => !node.categories.length)).toHaveLength(6);
  for (const node of exercises) {
    expect(node.pattern, node.id).toBe(movementProfile(node.id)?.primary);
    const [x, y] = vector(points.get(node.id)!);
    const alignment = directions.map(({ pattern, start }) => {
      const [dx, dy] = vector(start);
      return { pattern, score: (x * dx + y * dy) / Math.hypot(dx, dy) };
    });
    expect(alignment.sort((a, b) => b.score - a.score)[0]?.pattern, node.id).toBe(node.pattern);
  }
});

it('places familiar movements closer to the centre than specialised exercises', async () => {
  const { nodes } = mapPrototype(await siteData(), 'en');
  const points = mapPoints(nodes);
  const distance = (id: string) => {
    const point = points.get(id)!;
    return Math.hypot(point.x - MAP_CENTER.x, point.y - MAP_CENTER.y);
  };
  for (const [standard, specialised] of [
    ['pull-up', 'scapular-pull-up'],
    ['pull-up', 'inverted-row'],
    ['inverted-row', 'muscle-up'],
    ['muscle-up', 'muscle-up-transition'],
    ['push-up', 'pike-push-up'],
    ['pike-push-up', 'handstand-push-up'],
    ['handstand-push-up', 'mike-tyson-push-up'],
    ['dip', 'fedb-bench-dips'],
    ['squat', 'pistol-squat'],
    ['bear-crawl', 'handstand-walk'],
  ] as const) {
    expect(distance(standard), `${standard} before ${specialised}`).toBeLessThan(distance(specialised));
  }
});

it('keeps all twelve bearings on the visible edge when panning past the map centre', () => {
  const frame = { top: 80, bottom: 620, left: 40, right: 960 };
  for (const center of [MAP_CENTER, { x: -350, y: 900 }, { x: 1700, y: -50 }]) {
    const labels = directions.map(direction => directionLabel(center, direction, frame));
    expect(new Set(labels.map(({ x, y }) => [Math.round(x), Math.round(y)].join()))).toHaveLength(12);
    for (const { x, y } of labels) {
      expect(Math.min(x - frame.left, frame.right - x, y - frame.top, frame.bottom - y)).toBeCloseTo(0);
    }
  }
});

it('validates position shape, duplicate IDs, categories, sources and pinned revisions', async () => {
  const catalog = structuredClone(base);
  catalog.positions[0]!.tags.push('missing-tag');
  catalog.positions[0]!.sources.push({ source: 'missing-source', sourceId: 'pose', relation: 'exact' });
  catalog.positions[1]!.sources[0]!.revision = 'unpinned';
  catalog.positions.push(structuredClone(catalog.positions[0]!));
  const issues = await validateCatalog(catalog);
  for (const message of ['duplicate ID', 'unknown tag "missing-tag"', 'unknown reference source "missing-source"', 'reference revision must match "retrieved-2026-12-06"']) {
    expect(issues).toContainEqual(expect.objectContaining({ message }));
  }
  catalog.positions[0]!.description.en = '';
  expect(await validateCatalog(catalog)).toContainEqual(expect.objectContaining({ where: `positions/${catalog.positions[0]!.id}`, message: expect.stringContaining('fewer than 1 characters') }));
});

it('requires valid position replacements and explicit user approval for German wording', async () => {
  const catalog = structuredClone(base);
  catalog.positions[0]!.status = 'deprecated';
  expect(await validateCatalog(catalog)).toContainEqual(expect.objectContaining({ message: expect.stringContaining('replacedBy') }));
  catalog.positions[0]!.replacedBy = ['missing-position'];
  catalog.positions[1]!.name.de = 'Unapproved';
  const issues = await validateCatalog(catalog);
  expect(issues).toContainEqual(expect.objectContaining({ message: 'unknown successor "missing-position"' }));
  expect(issues).toContainEqual({ where: `position:${catalog.positions[1]!.id}`, message: 'German name has no approved review entry' });
});

it('retains published position IDs while accepting older releases without positions', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'position-retention-'));
  try {
    for (const version of ['0.1.0', '0.2.0']) await mkdir(join(dir, version));
    await writeFile(join(dir, '0.1.0/catalog.json'), JSON.stringify({ exercises: [{ id: 'push-up' }] }));
    await writeFile(join(dir, '0.2.0/catalog.json'), JSON.stringify({ positions: [{ id: 'downward-dog' }] }));
    const ids = await releasedIds(dir);
    expect(checkRetainedIds(base, ids)).toEqual([]);
    const changed = structuredClone(base);
    changed.positions = changed.positions.filter((position) => position.id !== 'downward-dog');
    expect(checkRetainedIds(changed, ids)).toContainEqual(expect.objectContaining({ where: 'positions/downward-dog', message: expect.stringContaining('published ID was removed') }));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
