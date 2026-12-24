import { movementProfile, type MovementProfile } from '../../../lib/model/movement.ts';
import { mapOrder, type MapOrder } from './map-order.ts';
import type { SiteData } from './catalog.ts';
import { path, type Locale } from './i18n.ts';

const MAP_TAGS = ['calisthenics', 'streetlifting', 'yoga'] as const;
export type MapCategory = (typeof MAP_TAGS)[number];
export interface MapCategoryLabel { id: MapCategory; label: string }
export interface MapNode {
  id: string;
  name: string;
  description: string;
  categories: MapCategory[];
  kind: 'Exercise' | 'Position';
  pattern?: MovementProfile['primary'];
  order: MapOrder;
  href: string | null;
  variants: { name: string; href: string }[];
}
export interface MapEdge { from: string; to: string; label: string }
export interface MapPrototype { categories: MapCategoryLabel[]; nodes: MapNode[]; edges: MapEdge[] }

export function mapPrototype(data: SiteData, locale: Locale): MapPrototype {
  const categories: MapCategoryLabel[] = MAP_TAGS.map((id) => ({ id, label: data.terms.get(id)!.name.en }));
  const nodes: MapNode[] = data.catalog.exercises.filter(exercise => exercise.status === 'active').map(exercise => {
    const variants = (data.variantsByExercise.get(exercise.id) ?? []).filter(variant => variant.status === 'active');
    return {
      id: exercise.id, name: exercise.name.en, description: exercise.description?.en ?? '',
      categories: MAP_TAGS.filter(tag => exercise.tags?.includes(tag)), kind: 'Exercise',
      pattern: movementProfile(exercise.id)?.primary, order: mapOrder(exercise.id, variants),
      href: path(locale, 'exercises', exercise.id),
      variants: variants.map(variant => ({ name: variant.name.en, href: path(locale, 'variants', variant.id) })),
    };
  });
  nodes.push(...data.catalog.positions.filter((position) => position.status === 'active' && MAP_TAGS.some((tag) => position.tags.includes(tag))).map((position): MapNode => ({
    id: `position:${position.id}`, name: position.name.en, description: position.description.en,
    categories: MAP_TAGS.filter((tag) => position.tags.includes(tag)), kind: 'Position', order: mapOrder(`position:${position.id}`, []), href: null, variants: [],
  })));
  const edges: MapEdge[] = [
    { from: 'mike-tyson-push-up', to: 'push-up', label: 'Includes a phase of' },
    { from: 'mike-tyson-push-up', to: 'position:downward-dog', label: 'Moves toward' },
    { from: 'fedb-bench-dips', to: 'dip', label: 'Related movement' },
    { from: 'scapular-pull-up', to: 'pull-up', label: 'Related movement' },
    { from: 'muscle-up-transition', to: 'muscle-up', label: 'Related movement' },
    { from: 'pike-push-up', to: 'handstand-push-up', label: 'Related movement' },
    { from: 'wall-handstand', to: 'handstand-push-up', label: 'Related movement' },
    { from: 'handstand-walk', to: 'wall-handstand', label: 'Related movement' },
    { from: 'inverted-row', to: 'pull-up', label: 'Related movement' },
    { from: 'pike-push-up', to: 'push-up', label: 'Related movement' },
  ];
  const ids = new Set(nodes.map((node) => node.id));
  return { categories, nodes, edges: edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)) };
}
