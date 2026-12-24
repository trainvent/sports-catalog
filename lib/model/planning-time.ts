import type { SportsAssumptions, Variant } from './types.ts';

export const STANDARD_TEMPO = { concentric: 1, eccentric: 2 };
export const EXPLOSIVE_PULL_UP_TEMPO = { concentric: 0.5, eccentric: 2 };

const pullUpTempo = new Map([
  ['pull-up', STANDARD_TEMPO],
  ['pull-up-explosive', EXPLOSIVE_PULL_UP_TEMPO],
]);

/** Planning estimates do not prescribe movement tempo or replace timed work. */
export function planningSecondsPerUnit(assumptions: SportsAssumptions, variantId: string, setupId: string, unit: Variant['unit']): number | null {
  if (unit === 'seconds') return 1;
  if (unit !== 'reps' && unit !== 'metres') return null;
  for (const scope of [setupId, null]) {
    const entry = assumptions.entries.find(entry => entry.variantId === variantId && entry.setupId === scope);
    if (entry?.planningSecondsPerUnit != null) return entry.planningSecondsPerUnit;
  }
  const tempo = pullUpTempo.get(variantId);
  if (tempo && unit === 'reps' && assumptions.planningTime) return tempo.concentric + tempo.eccentric;
  return (unit === 'reps' ? assumptions.planningTime?.secondsPerRep : assumptions.planningTime?.secondsPerMetre) ?? null;
}
