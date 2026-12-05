import type { Locale } from '../config.ts';
import type { CompositionDefinition } from './composition.ts';

export type LocalizedText = { en: string } & Partial<Record<Locale, string>>;
export type LocalizedList = { en: string[] } & Partial<Record<Locale, string[]>>;
export type Status = 'active' | 'deprecated';
export type ReviewStatus = 'reviewed' | 'unreviewed';
export type Level = 'beginner' | 'intermediate' | 'expert' | 'unknown';
export type Muscles = string[] | 'unknown';
export type Balance = number | null;
export type Classified = string; // vocabulary ID, 'unknown' or 'inapplicable'

export interface SourceRef {
  source: 'free-exercise-db' | 'sports';
  sourceId: string;
  relation: 'exact' | 'related' | 'local-definition';
  revision?: string;
  path?: string;
  note?: string;
}

interface Lifecycle {
  id: string;
  status: Status;
  replacedBy?: string[];
  reviewStatus: ReviewStatus;
  name: LocalizedText;
  description?: LocalizedText;
  sources: SourceRef[];
}

export interface Exercise extends Lifecycle {
  familyStatus: 'resolved' | 'unresolved';
  aliases?: LocalizedList;
  balance: Balance;
  static: boolean | 'unknown';
  tags?: string[];
  primaryMuscles?: Muscles;
  secondaryMuscles?: Muscles;
  instructions?: LocalizedList;
  /** Raw upstream force label; never converted into a balance. */
  sourceForce?: string;
}

export type Grip = 'unknown' | 'inapplicable' | { orientation?: 0 | 0.5 | 1; description?: LocalizedText };

export interface CompatibleSetup {
  setupId: string;
  reviewStatus: ReviewStatus;
  level?: Level;
  balance?: Balance;
  primaryMuscles?: Muscles;
  secondaryMuscles?: Muscles;
  note?: LocalizedText;
  sources?: SourceRef[];
}

export interface Variant extends Lifecycle {
  exerciseId: string;
  execution: Classified;
  range: Classified;
  grip: Grip;
  unit: 'reps' | 'seconds' | 'metres' | 'unknown';
  countBasis: 'bilateral' | 'per-side' | 'inapplicable' | 'unknown';
  loadConvention: 'added' | 'total-external' | 'combined-pair' | 'inapplicable' | 'unknown';
  level: Level;
  balance?: Balance;
  tags?: string[];
  primaryMuscles?: Muscles;
  secondaryMuscles?: Muscles;
  instructions?: LocalizedList;
  setups: CompatibleSetup[];
}

export type Resistance = 'unknown' | 'inapplicable' | { device: string | null; effect: 'assisting' | 'resisting' | 'none' | 'unknown' };

export interface Setup extends Lifecycle {
  equipment: string[] | 'unknown';
  resistance: Resistance;
  sourceTerms?: (string | null)[];
}

export interface Equipment extends Lifecycle {
  sourceTerms?: string[];
}

export interface Station {
  variantId: string;
  setupId: string;
  workSeconds: number;
  restSeconds: number;
  repetitionRule?: LocalizedText;
}

export interface Composite extends Lifecycle {
  rounds: number | 'per-session';
  stations: Station[];
}

export interface Term {
  id: string;
  name: LocalizedText;
  description?: LocalizedText;
}

export interface Vocabulary {
  muscles: (Term & { region: string | null; sourceTerms: string[] })[];
  regions: (Term & { views: ('front' | 'back')[] })[];
  executions: Term[];
  ranges: (Term & { description: LocalizedText; exerciseIds?: string[] })[];
  tags: Term[];
  labels: Term[];
}

export interface AssumptionEntry {
  variantId: string;
  setupId: string | null;
  defaultDifficulty: number | null;
  weightFactor: number | null;
  provenance: SourceRef;
}

export interface SportsAssumptions {
  profileVersion: string;
  levelMapping: { version: string; beginner: number; intermediate: number; expert: number };
  entries: AssumptionEntry[];
}

export interface ReviewEntry {
  target: string;
  field: 'name' | 'description';
  en: string;
  de: string;
  draftSource?: string;
}

export interface ReviewBatch {
  id: string;
  kind: 'entries' | 'ui';
  status: 'pending' | 'approved' | 'changes-requested';
  requestedOn: string;
  approvedOn?: string;
  approval?: string;
  uiDictionarySha256?: string;
  entries: ReviewEntry[];
}

export interface TranslationReview {
  coreSet: { target: string; sportsIds: string[] }[];
  batches: ReviewBatch[];
}

export interface UpstreamRecord {
  id: string;
  name: string;
  force: string | null;
  level: 'beginner' | 'intermediate' | 'expert';
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
}

export interface UpstreamSource {
  id: 'free-exercise-db';
  name: string;
  homepage: string;
  revision: string;
  sourceUrl: string;
  licenseUrl: string;
  license: string;
  recordUrlTemplate: string;
  snapshotFile: string;
  licenseFile: string;
  sha256: string;
  entries: number;
  provisionalIdPrefix: string;
  imagesImported: false;
}

export interface SportsSource {
  id: 'sports';
  name: string;
  revision: string;
  note: string;
  files: Record<string, string>;
  consultedPaths: string[];
}

export interface SourceAccount {
  source: 'free-exercise-db';
  sourceId: string;
  treatment: 'curated' | 'provisional' | 'deprecated';
  targets: { kind: 'exercise' | 'variant'; id: string }[];
}

/** Explicit pre-publication consolidations or post-publication retirements of provisional IDs. */
export interface ProvisionalOverride {
  sourceId: string;
  replacedBy: { exercises: string[]; variants: string[] };
  reason: string;
}

/** Reviewed refinements of a provisional import: a specific setup and/or a cleaner English name. */
export interface SourceOverride {
  sourceId: string;
  setupId?: string;
  name?: string;
}

export interface SportsMapping {
  source: 'sports';
  revision: string;
  path: string;
  note: string;
  entries: {
    sportsId: string;
    name: string;
    aliases: string[];
    status: 'mapped' | 'flagged' | 'needs-decision';
    targets: { variantId: string; setupId: string }[];
    composite?: string;
    note?: string;
  }[];
}

export interface Catalog {
  compositions: CompositionDefinition[];
  exercises: Exercise[];
  variants: Variant[];
  setups: Setup[];
  equipment: Equipment[];
  composites: Composite[];
  vocabulary: Vocabulary;
  assumptions: SportsAssumptions;
  review: TranslationReview;
  upstream: { source: UpstreamSource; records: UpstreamRecord[]; snapshotSha256: string; overrides: SourceOverride[] };
  sports: SportsSource;
  sportsMapping: SportsMapping;
  accounting: SourceAccount[];
}
