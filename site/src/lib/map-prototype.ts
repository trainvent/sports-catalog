import { movementProfile, type MovementProfile } from '../../../lib/model/movement.ts';
import type { ReviewStatus } from '../../../lib/model/types.ts';
import { MAP_PROTOTYPE_UI as ui } from './map-ui.ts';
import { mapCategories, type MapCategory, type MapCategoryLabel } from './map-categories.ts';
import { mapOrder, type MapOrder } from './map-order.ts';
import type { SiteData } from './catalog.ts';
import { path, type Locale } from './i18n.ts';

export interface MapNode {
  id: string;
  name: string;
  description: string;
  categories: MapCategory[];
  kind: 'Exercise' | 'Position';
  reviewStatus: ReviewStatus;
  pattern?: MovementProfile['primary'];
  order: MapOrder;
  href: string | null;
  variants: { name: string; href: string }[];
}
export interface MapEdge { from: string; to: string; label: string }
export interface MapPrototype {
  categories: MapCategoryLabel[];
  reviewLabels: Record<ReviewStatus, string>;
  nodes: MapNode[];
  edges: MapEdge[];
}

export function mapPrototype(data: SiteData, locale: Locale): MapPrototype {
  const { categories, membership } = mapCategories(data, locale);
  const nodes: MapNode[] = data.catalog.exercises.filter(exercise => exercise.status === 'active').map(exercise => {
    const variants = (data.variantsByExercise.get(exercise.id) ?? []).filter(variant => variant.status === 'active');
    const fullyReviewed = exercise.reviewStatus === 'reviewed' && variants.length > 0 && variants.every(variant =>
      variant.reviewStatus === 'reviewed' && variant.setups.length > 0 && variant.setups.every(pair =>
        pair.reviewStatus === 'reviewed' && data.setups.get(pair.setupId)?.reviewStatus === 'reviewed'));
    return {
      id: exercise.id, name: exercise.name.en, description: exercise.description?.en ?? '',
      categories: membership(exercise.id, exercise.tags), kind: 'Exercise',
      reviewStatus: fullyReviewed ? 'reviewed' : 'unreviewed',
      pattern: movementProfile(exercise.id)?.primary, order: mapOrder(exercise.id, variants),
      href: path(locale, 'exercises', exercise.id),
      variants: variants.map(variant => ({ name: variant.name.en, href: path(locale, 'variants', variant.id) })),
    };
  });
  for (const position of data.catalog.positions) {
    if (position.status !== 'active') continue;
    const id = `position:${position.id}`;
    const groups = membership(id, position.tags);
    if (!groups.length) continue;
    nodes.push({
      id, name: position.name.en, description: position.description.en,
      reviewStatus: position.reviewStatus,
      categories: groups, kind: 'Position', order: mapOrder(id, []), href: null, variants: [],
    });
  }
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
  return { categories, reviewLabels: ui.review[locale], nodes, edges: edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)) };
}
