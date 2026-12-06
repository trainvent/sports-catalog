import type { DiscoveryScope } from '../../../lib/model/discovery.ts';

const CLASSIFICATION_STATES = new Set(['unknown', 'inapplicable', 'described']);

export function exerciseFilterScope(scope: DiscoveryScope): DiscoveryScope {
  const choices = (values: string[]) => {
    const options = [...new Set(values.filter((value) => !CLASSIFICATION_STATES.has(value)))];
    return options.length > 1 ? options : [];
  };
  return {
    facets: Object.fromEntries(Object.entries(scope.facets).map(([key, values]) => [key, choices(values ?? [])])),
    composition: Object.fromEntries(Object.entries(scope.composition).map(([id, values]) => [id, choices(values)])),
  };
}
