import type { SiteData } from './catalog.ts';
import { path, type Locale } from './i18n.ts';

export const MAP_PROTOTYPE_UI = {
  title: 'Movement map', sketch: 'Map sketch', search: 'Find a movement', all: 'All',
  open: 'Open exercise', variants: 'Variants', connect: 'Connect', cancel: 'Cancel',
  connections: 'Connections', noConnections: 'No connections yet', empty: 'No matching movements',
  reset: 'Reset view', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
  connectionPrompt: 'Choose a dot to connect to {name}',
  status: '{nodes} movements · {edges} connections', related: 'Related movement',
} as const;

const MAP_TAGS = ['calisthenics', 'streetlifting'] as const;
export type MapCategory = (typeof MAP_TAGS)[number] | 'yoga';
export interface MapCategoryLabel { id: MapCategory; label: string }
export interface MapNode {
  id: string;
  name: string;
  description: string;
  categories: MapCategory[];
  kind: 'Exercise' | 'Position';
  href: string | null;
  variants: { name: string; href: string }[];
}
export interface MapEdge { from: string; to: string; label: string }
export interface MapPrototype { categories: MapCategoryLabel[]; nodes: MapNode[]; edges: MapEdge[] }

export function mapPrototype(data: SiteData, locale: Locale): MapPrototype {
  const categories: MapCategoryLabel[] = MAP_TAGS.map((id) => ({ id, label: data.terms.get(id)!.name.en }));
  categories.push({ id: 'yoga', label: 'Yoga' });
  const nodes: MapNode[] = data.catalog.exercises.filter((exercise) => exercise.status === 'active' && MAP_TAGS.some((tag) => exercise.tags?.includes(tag))).map((exercise) => ({
    id: exercise.id, name: exercise.name.en, description: exercise.description?.en ?? '',
    categories: MAP_TAGS.filter((tag) => exercise.tags?.includes(tag)), kind: 'Exercise', href: path(locale, 'exercises', exercise.id),
    variants: (data.variantsByExercise.get(exercise.id) ?? []).filter((variant) => variant.status === 'active').map((variant) => ({ name: variant.name.en, href: path(locale, 'variants', variant.id) })),
  }));
  nodes.push({ id: 'sketch:downward-dog', name: 'Downward-dog position', description: 'The position approached during the rock-back phase in this movement sketch.', categories: ['yoga'], kind: 'Position', href: null, variants: [] });
  const edges: MapEdge[] = [
    { from: 'mike-tyson-push-up', to: 'push-up', label: 'Includes a phase of' },
    { from: 'mike-tyson-push-up', to: 'sketch:downward-dog', label: 'Moves toward' },
    { from: 'chin-up', to: 'pull-up', label: 'Related movement' },
    { from: 'fedb-bench-dips', to: 'dip', label: 'Related movement' },
    { from: 'scapular-pull-up', to: 'pull-up', label: 'Related movement' },
    { from: 'muscle-up-transition', to: 'muscle-up', label: 'Related movement' },
    { from: 'pike-push-up', to: 'handstand-push-up', label: 'Related movement' },
    { from: 'wall-handstand', to: 'handstand-push-up', label: 'Related movement' },
    { from: 'handstand-walk', to: 'wall-handstand', label: 'Related movement' },
    { from: 'inverted-row', to: 'pull-up', label: 'Related movement' },
    { from: 'pike-push-up', to: 'push-up', label: 'Related movement' },
  ];
  return { categories, nodes, edges };
}
