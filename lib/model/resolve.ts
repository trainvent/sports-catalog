import { planningSecondsPerUnit } from './planning-time.ts';
import type {
  AssumptionEntry,
  Balance,
  Catalog,
  CompatibleSetup,
  Exercise,
  Level,
  LocalizedList,
  Muscles,
  SourceRef,
  Variant,
} from './types.ts';

/** Where a resolved value came from: the pair, the variant, the exercise, or nowhere (unknown). */
export type Origin = 'pair' | 'variant' | 'exercise' | 'none';
export interface Resolved<T> {
  value: T;
  origin: Origin;
}

export type ForceClass = 'pull' | 'push' | 'mixed';
export interface Force {
  /** Derived from the resolved balance: 0 pull, 1 push, 0.1–0.9 mixed; null when balance is unknown. */
  dynamic: ForceClass | null;
  static: boolean | 'unknown';
  /** Filter memberships: mixed movements appear under pull, push and mixed. */
  filters: (ForceClass | 'static')[];
}

export function forceFrom(balance: Balance, isStatic: boolean | 'unknown'): Force {
  const dynamic: ForceClass | null = balance === null ? null : balance === 0 ? 'pull' : balance === 1 ? 'push' : 'mixed';
  const filters: Force['filters'] = dynamic === 'mixed' ? ['pull', 'push', 'mixed'] : dynamic ? [dynamic] : [];
  if (isStatic === true) filters.push('static');
  return { dynamic, static: isStatic, filters };
}

/** Absent means inherit; null / "unknown" is an explicit unknown that stops inheritance. */
function inherit<T>(pair: T | undefined, variant: T | undefined, exercise: T | undefined, unknown: T): Resolved<T> {
  if (pair !== undefined) return { value: pair, origin: 'pair' };
  if (variant !== undefined) return { value: variant, origin: 'variant' };
  if (exercise !== undefined) return { value: exercise, origin: 'exercise' };
  return { value: unknown, origin: 'none' };
}

export interface ResolvedMetadata {
  balance: Resolved<Balance>;
  force: Force;
  level: Resolved<Level>;
  primaryMuscles: Resolved<Muscles>;
  secondaryMuscles: Resolved<Muscles>;
}

export function resolveMetadata(exercise: Exercise, variant: Variant, pair?: CompatibleSetup): ResolvedMetadata {
  const balance = inherit<Balance>(pair?.balance, variant.balance, exercise.balance, null);
  return {
    balance,
    force: forceFrom(balance.value, exercise.static === true && variant.unit === 'reps' ? false : exercise.static),
    level: inherit<Level>(pair?.level, variant.level, undefined, 'unknown'),
    primaryMuscles: inherit<Muscles>(pair?.primaryMuscles, variant.primaryMuscles, exercise.primaryMuscles, 'unknown'),
    secondaryMuscles: inherit<Muscles>(pair?.secondaryMuscles, variant.secondaryMuscles, exercise.secondaryMuscles, 'unknown'),
  };
}

export function resolveInstructions(exercise: Exercise, variant: Variant): Resolved<LocalizedList | null> {
  return inherit<LocalizedList | null>(undefined, variant.instructions, exercise.instructions, null);
}

export type AssumptionProvenance =
  | { kind: 'sports-reviewed'; scope: 'pair' | 'variant'; ref: SourceRef }
  | { kind: 'level-mapping'; mappingVersion: string; level: Exclude<Level, 'unknown'>; levelOrigin: Origin }
  | { kind: 'none' };

export interface ResolvedAssumption {
  variantId: string;
  setupId: string;
  defaultDifficulty: number | null;
  difficultyProvenance: AssumptionProvenance;
  weightFactor: number | null;
  weightFactorProvenance: AssumptionProvenance;
  planningSecondsPerUnit?: number | null;
}

/**
 * One entry per active variant/compatible-setup pair. Reviewed Sports values win
 * (pair-specific before variant-wide); otherwise difficulty follows the agreed
 * level mapping. A missing value stays null, never zero.
 */
export function resolveAssumptions(catalog: Catalog): ResolvedAssumption[] {
  const { levelMapping, entries } = catalog.assumptions;
  const exact = new Map<string, AssumptionEntry>();
  for (const entry of entries) exact.set(`${entry.variantId}|${entry.setupId ?? '*'}`, entry);
  const exercises = new Map(catalog.exercises.map((e) => [e.id, e]));
  const result: ResolvedAssumption[] = [];
  for (const variant of catalog.variants) {
    // Recorded workbooks keep exact retired IDs and their reviewed coefficients.
    if (variant.status !== 'active' && !entries.some(entry => entry.variantId === variant.id)) continue;
    const exercise = exercises.get(variant.exerciseId)!;
    for (const pair of variant.setups) {
      const specific = exact.get(`${variant.id}|${pair.setupId}`);
      const wide = exact.get(`${variant.id}|*`);
      const pick = (field: 'defaultDifficulty' | 'weightFactor') => {
        for (const [entry, scope] of [[specific, 'pair'], [wide, 'variant']] as const) {
          if (entry && entry[field] !== null) {
            return { value: entry[field], provenance: { kind: 'sports-reviewed', scope, ref: entry.provenance } as AssumptionProvenance };
          }
        }
        return undefined;
      };
      const level = resolveMetadata(exercise, variant, pair).level;
      const reviewedDifficulty = pick('defaultDifficulty');
      const difficulty =
        reviewedDifficulty ??
        (level.value !== 'unknown'
          ? {
              value: levelMapping[level.value],
              provenance: { kind: 'level-mapping', mappingVersion: levelMapping.version, level: level.value, levelOrigin: level.origin } as AssumptionProvenance,
            }
          : { value: null, provenance: { kind: 'none' } as AssumptionProvenance });
      const factor = pick('weightFactor') ?? { value: null, provenance: { kind: 'none' } as AssumptionProvenance };
      result.push({
        variantId: variant.id,
        setupId: pair.setupId,
        defaultDifficulty: difficulty.value,
        difficultyProvenance: difficulty.provenance,
        weightFactor: factor.value,
        weightFactorProvenance: factor.provenance,
        planningSecondsPerUnit: planningSecondsPerUnit(catalog.assumptions, variant.id, pair.setupId, variant.unit),
      });
    }
  }
  return result;
}

/** Sports planning adjustment; signed kg (negative = quantified assistance). Null stays unavailable. */
export function adjustDifficulty(base: number | null, kg: number | null, factor: number | null, cap = 10): number | null {
  if (base === null || kg === null || factor === null) return null;
  if (![base, kg, factor].every(Number.isFinite) || factor < 0) return null;
  const adjusted = kg >= 0 ? base * (1 + kg * factor) : base / (1 + Math.abs(kg) * factor);
  return Math.min(adjusted, cap);
}
