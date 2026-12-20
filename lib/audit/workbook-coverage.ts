import type { exportExercise, exportVariant } from '../export/build.ts';
import { resolveConfiguration, type CompositionDefinition, type Selections } from '../model/composition.ts';
import type { AssumptionProvenance, ResolvedAssumption, ResolvedMetadata } from '../model/resolve.ts';
import type { Composite, Equipment, LocalizedList, LocalizedText, ReviewStatus, Setup, SourceRef, Variant, Vocabulary } from '../model/types.ts';
import type { Locale } from '../config.ts';

export interface WorkbookCatalog {
  release: string;
  schemaVersion: string;
  apiVersion: string;
  exercises: ReturnType<typeof exportExercise>[];
  variants: ReturnType<typeof exportVariant>[];
  setups: Setup[];
  equipment?: Equipment[];
  compositions?: CompositionDefinition[];
  composites?: Composite[];
  vocabulary?: Vocabulary;
  sources?: { id: string; name: string; revision?: string }[];
  sportsAssumptions: {
    profileVersion: string;
    planningTime?: import('../model/types.ts').SportsAssumptions['planningTime'];
    levelMapping: { version: string; beginner: number; intermediate: number; expert: number };
    entries: ResolvedAssumption[];
  };
}

export interface WorkbookPairReference {
  variantId: string;
  setupId: string;
}

export interface CoverageIssue {
  code: 'missing_variant' | 'deprecated_variant' | 'missing_exercise' | 'deprecated_exercise' | 'missing_setup' | 'deprecated_setup' | 'unsupported_setup' | 'missing_composition' | 'invalid_configuration' | 'ambiguous_evidence';
  id: string;
  replacements?: string[];
}

export interface MetadataGap {
  field: string;
  state: 'unknown' | 'untranslated';
}

export interface ResolvedWorkbookExercise extends WorkbookPairReference {
  key: string;
  exerciseId: string;
  name: LocalizedText;
  setupName: LocalizedText;
  unit: Variant['unit'];
  countBasis: Variant['countBasis'];
  loadConvention: Variant['loadConvention'];
  metadata: ResolvedMetadata;
  instructions: LocalizedList | null;
  instructionsOrigin: 'variant' | 'exercise' | 'none';
  planning: {
    secondsPerUnit?: number | null;
    defaultDifficulty: number | null;
    difficultyProvenance: AssumptionProvenance;
    weightFactor: number | null;
    weightFactorProvenance: AssumptionProvenance;
  };
  review: { exercise: ReviewStatus; variant: ReviewStatus; setup: ReviewStatus; pair: ReviewStatus };
  sources: { exercise: SourceRef[]; variant: SourceRef[]; setup: SourceRef[]; pair: SourceRef[] };
  gaps: MetadataGap[];
}

export type WorkbookPairResolution = { status: 'resolved'; row: ResolvedWorkbookExercise } | { status: 'invalid'; issues: CoverageIssue[] };

export function resolveWorkbookPair(catalog: WorkbookCatalog, reference: WorkbookPairReference, locale: Locale = 'en', existingVariantIds: ReadonlySet<string> = new Set()): WorkbookPairResolution {
  const variant = catalog.variants.find((entry) => entry.id === reference.variantId);
  if (!variant) return { status: 'invalid', issues: [{ code: 'missing_variant', id: reference.variantId }] };
  if (variant.status === 'deprecated' && !existingVariantIds.has(variant.id)) return { status: 'invalid', issues: [{ code: 'deprecated_variant', id: variant.id, replacements: variant.replacedBy ?? [] }] };
  const exercise = catalog.exercises.find((entry) => entry.id === variant.exerciseId);
  if (!exercise) return { status: 'invalid', issues: [{ code: 'missing_exercise', id: variant.exerciseId }] };
  if (exercise.status === 'deprecated') return { status: 'invalid', issues: [{ code: 'deprecated_exercise', id: exercise.id, replacements: exercise.replacedBy ?? [] }] };
  const setup = catalog.setups.find((entry) => entry.id === reference.setupId);
  if (!setup) return { status: 'invalid', issues: [{ code: 'missing_setup', id: reference.setupId }] };
  if (setup.status === 'deprecated') return { status: 'invalid', issues: [{ code: 'deprecated_setup', id: setup.id, replacements: setup.replacedBy ?? [] }] };
  const pair = variant.setups.find((entry) => entry.setupId === reference.setupId);
  if (!pair) return { status: 'invalid', issues: [{ code: 'unsupported_setup', id: reference.setupId }] };
  const assumption = catalog.sportsAssumptions.entries.find((entry) => entry.variantId === variant.id && entry.setupId === setup.id);
  const planning = assumption ? {
    secondsPerUnit: assumption.planningSecondsPerUnit ?? null,
    defaultDifficulty: assumption.defaultDifficulty,
    difficultyProvenance: assumption.difficultyProvenance,
    weightFactor: assumption.weightFactor,
    weightFactorProvenance: assumption.weightFactorProvenance,
  } : { defaultDifficulty: null, difficultyProvenance: { kind: 'none' } as const, weightFactor: null, weightFactorProvenance: { kind: 'none' } as const };
  const metadata = pair.resolved;
  const gaps: MetadataGap[] = [];
  const unknown = (field: string, value: unknown) => { if (value === null || value === 'unknown') gaps.push({ field, state: 'unknown' }); };
  for (const [field, value] of Object.entries({ execution: variant.execution, range: variant.range, grip: variant.grip, unit: variant.unit, countBasis: variant.countBasis, loadConvention: variant.loadConvention, balance: metadata.balance.value, static: metadata.force.static, level: metadata.level.value, primaryMuscles: metadata.primaryMuscles.value, secondaryMuscles: metadata.secondaryMuscles.value, defaultDifficulty: planning.defaultDifficulty, weightFactor: planning.weightFactor, instructions: variant.resolved.instructions.value })) unknown(field, value);
  if (!variant.name[locale]) gaps.push({ field: `name.${locale}`, state: 'untranslated' });
  if (!setup.name[locale]) gaps.push({ field: `setupName.${locale}`, state: 'untranslated' });
  const instructions = variant.resolved.instructions.value;
  if (instructions && !instructions[locale]) gaps.push({ field: `instructions.${locale}`, state: 'untranslated' });
  const origin = variant.resolved.instructions.origin;
  return { status: 'resolved', row: {
    key: `${variant.id}|${setup.id}`, exerciseId: exercise.id, variantId: variant.id, setupId: setup.id,
    name: variant.name, setupName: setup.name, unit: variant.unit, countBasis: variant.countBasis, loadConvention: variant.loadConvention,
    metadata, instructions, instructionsOrigin: origin === 'variant' || origin === 'exercise' ? origin : 'none', planning,
    review: { exercise: exercise.reviewStatus, variant: variant.reviewStatus, setup: setup.reviewStatus, pair: pair.reviewStatus },
    sources: { exercise: exercise.sources, variant: variant.sources, setup: setup.sources, pair: pair.sources ?? [] }, gaps,
  } };
}

export type ConfigurationCoverage =
  | { status: 'invalid'; issues: CoverageIssue[] }
  | { status: 'unverified'; key: string; exerciseId: string; selections: Selections }
  | { status: 'resolved'; key: string; exerciseId: string; selections: Selections; row: ResolvedWorkbookExercise };

export function resolveWorkbookConfiguration(catalog: WorkbookCatalog, exerciseId: string, selections: Selections, locale: Locale = 'en'): ConfigurationCoverage {
  const exercise = catalog.exercises.find((entry) => entry.id === exerciseId);
  if (!exercise) return { status: 'invalid', issues: [{ code: 'missing_exercise', id: exerciseId }] };
  if (exercise.status === 'deprecated') return { status: 'invalid', issues: [{ code: 'deprecated_exercise', id: exercise.id, replacements: exercise.replacedBy ?? [] }] };
  const definition = catalog.compositions?.find((entry) => entry.id === exerciseId);
  if (!definition) return { status: 'invalid', issues: [{ code: 'missing_composition', id: exerciseId }] };
  const configuration = resolveConfiguration(definition, selections);
  if (!configuration.permitted) return { status: 'invalid', issues: configuration.problems.map((problem) => ({ code: 'invalid_configuration', id: problem.tunerId })) };
  if (!configuration.evidence.length) return { status: 'unverified', key: configuration.key, exerciseId, selections: configuration.selections };
  const references = [...new Map(configuration.evidence.map((entry) => [`${entry.variantId}|${entry.setupId}`, entry])).values()];
  if (references.length !== 1) return { status: 'invalid', issues: [{ code: 'ambiguous_evidence', id: configuration.key }] };
  const resolved = resolveWorkbookPair(catalog, references[0]!, locale);
  return resolved.status === 'resolved' ? { ...resolved, key: configuration.key, exerciseId, selections: configuration.selections } : resolved;
}

export interface WorkbookInventoryEntry {
  sportsId: string;
  name: string;
  status: 'mapped' | 'flagged' | 'needs-decision';
  targets: WorkbookPairReference[];
  composite?: string;
  note?: string;
}

export interface WorkbookInventoryCoverage {
  sourceId: string;
  name: string;
  sourceStatus: WorkbookInventoryEntry['status'];
  status: 'resolved' | 'ambiguous' | 'needs-review' | 'invalid' | 'composite';
  compositeId?: string;
  candidates: WorkbookPairResolution[];
  note?: string;
}

export function auditWorkbookInventory(catalog: WorkbookCatalog, entries: WorkbookInventoryEntry[], locale: Locale = 'en'): WorkbookInventoryCoverage[] {
  return entries.map((entry) => {
    const composite = entry.composite ? catalog.composites?.find((candidate) => candidate.id === entry.composite && candidate.status === 'active') : undefined;
    const targets = composite ? composite.stations.map((station) => ({ variantId: station.variantId, setupId: station.setupId })) : entry.targets;
    const candidates = targets.map((target) => resolveWorkbookPair(catalog, target, locale));
    const status = entry.status !== 'mapped' ? 'needs-review' : (entry.composite && !composite) || candidates.some((candidate) => candidate.status === 'invalid') || !candidates.length ? 'invalid' : composite ? 'composite' : candidates.length === 1 ? 'resolved' : 'ambiguous';
    return { sourceId: entry.sportsId, name: entry.name, sourceStatus: entry.status, status, ...(entry.composite ? { compositeId: entry.composite } : {}), candidates, ...(entry.note ? { note: entry.note } : {}) };
  });
}
