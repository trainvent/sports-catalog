import { movementProfile, type MovementProfile } from '../../../lib/model/movement.ts';
import { configurationQuery, resolveConfiguration } from '../../../lib/model/composition.ts';
import { pairDisplayName } from '../../../lib/model/display-names.ts';
import type { ReviewStatus } from '../../../lib/model/types.ts';
import { MAP_PROTOTYPE_UI as ui } from './map-ui.ts';
import { mapCategories, type MapCategory, type MapCategoryLabel } from './map-categories.ts';
import { isCatalogueEntry, movedSquatPreset, SISSY_SQUAT, SQUAT, squatQuery, squatSummary, squatVariations } from './squat-family.ts';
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

function squatPresetLinks(data: SiteData, locale: Locale) {
  return squatVariations.flatMap(({ id }) => {
    const definition = data.catalog.compositions.find(entry => entry.id === id)!;
    return definition.presets.flatMap(preset => {
      const variant = data.variants.get(preset.variantId)!;
      const name = pairDisplayName(`${variant.id}|${preset.setupId}`, variant.name).en;
      if (name === variant.name.en || !resolveConfiguration(definition, preset.selections).permitted) return [];
      const query = configurationQuery(definition, preset.selections);
      return [{ name, href: path(locale, 'exercises', SQUAT) + '?' + squatQuery(id, query) }];
    });
  });
}

export function mapPrototype(data: SiteData, locale: Locale): MapPrototype {
  const { categories, membership } = mapCategories(data, locale);
  const active = new Map(data.catalog.exercises.filter(e => e.status === 'active').map(e => [e.id, e]));
  const nodes: MapNode[] = [...active.values()].filter(exercise => isCatalogueEntry(exercise.id)).map(exercise => {
    const family = exercise.id === SQUAT;
    const members = family ? squatVariations.flatMap(({ id }) => active.get(id) ?? []) : [exercise];
    const variants = members.flatMap(member => data.variantsByExercise.get(member.id) ?? []).filter(v => v.status === 'active');
    const variantTags = variants.flatMap(variant => variant.tags ?? []);
    const fullyReviewed = members.every(member => member.reviewStatus === 'reviewed') && variants.length > 0 && variants.every(variant =>
      variant.reviewStatus === 'reviewed' && variant.setups.length > 0 && variant.setups.every(pair =>
        pair.reviewStatus === 'reviewed' && data.setups.get(pair.setupId)?.reviewStatus === 'reviewed'));
    return {
      id: exercise.id, name: exercise.name.en, description: family ? squatSummary(squatVariations, locale) : exercise.description?.en ?? '',
      categories: [...new Set(members.flatMap(member => membership(member.id, [...(member.tags ?? []), ...variantTags])))], kind: 'Exercise',
      reviewStatus: fullyReviewed ? 'reviewed' : 'unreviewed',
      pattern: movementProfile(exercise.id)?.primary, order: mapOrder(exercise.id, variants),
      href: path(locale, 'exercises', exercise.id),
      variants: [
        ...(family ? members.slice(1).map(member => ({
          name: data.variants.get(member.id)?.name.en ?? member.name.en,
          href: path(locale, 'exercises', SQUAT) + '?' + squatQuery(member.id),
        })) : []),
        ...(family ? squatPresetLinks(data, locale) : []),
        ...variants.filter(variant => !family || !members.some(member => member.id === variant.id))
          .map(variant => {
            const moved = (family || exercise.id === SISSY_SQUAT) && movedSquatPreset(data, variant.id);
            const definition = data.catalog.compositions.find(entry => entry.id === variant.exerciseId);
            const preset = definition?.presets.find(entry => entry.variantId === variant.id && resolveConfiguration(definition, entry.selections).permitted);
            if (definition && preset && !moved) {
              const config = configurationQuery(definition, preset.selections);
              const query = family ? squatQuery(definition.id, config) : config;
              return { name: variant.name.en, href: path(locale, 'exercises', exercise.id) + '?' + query };
            }
            const href = moved ? path(locale, 'exercises', exercise.id) + '?' + moved.query : path(locale, 'variants', variant.id);
            return { name: variant.name.en, href };
          }),
      ],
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
    { from: 'frog-stand', to: 'planche', label: 'Related movement' },
    { from: 'planche', to: 'push-up', label: 'Related movement' },
    { from: 'front-lever', to: 'inverted-row', label: 'Related movement' },
    { from: 'back-lever', to: 'skin-the-cat', label: 'Related movement' },
    { from: 'skin-the-cat', to: 'inverted-ring-pike', label: 'Includes a phase of' },
    { from: 'dragon-flag', to: 'dragon-press', label: 'Related movement' },
    { from: 'l-sit', to: 'dip', label: 'Related movement' },
    { from: 'l-sit', to: 'pull-up', label: 'Related movement' },
    { from: 'l-sit', to: 'muscle-up', label: 'Related movement' },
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
