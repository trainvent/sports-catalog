import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import { sharedEnglish, SHARED_PREFIX, SHARED_TARGET } from './tuner-dictionary.ts';
import { LOCALES } from '../config.ts';
import type { Catalog, LocalizedText, ReviewEntry, Variant } from './types.ts';
import { compositionTexts, defaultSelections, resolveConfiguration, type Condition } from './composition.ts';

const SCHEMA_DIR = 'schemas';
const SCHEMA_ID_BASE = 'https://trnvnt.com/schemas/v1/';
const addFormats = addFormatsModule as unknown as (ajv: Ajv2020) => void;

export interface ValidationIssue {
  where: string;
  message: string;
}

const RECORD_SCHEMAS = {
  positions: 'position',
  exercises: 'exercise',
  variants: 'variant',
  setups: 'setup',
  equipment: 'equipment',
  composites: 'composite',
  compositions: 'composition',
} as const;

export async function createSchemaValidator(schemaDir = SCHEMA_DIR) {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false, strictRequired: false, allowUnionTypes: true });
  addFormats(ajv);
  for (const file of (await readdir(schemaDir)).filter((f) => f.endsWith('.schema.json')).sort()) {
    ajv.addSchema(JSON.parse(await readFile(join(schemaDir, file), 'utf8')));
  }
  return (schema: string, value: unknown, where: string): ValidationIssue[] => {
    const validate = ajv.getSchema(`${SCHEMA_ID_BASE}${schema}.schema.json`);
    if (!validate) throw new Error(`Unknown schema ${schema}`);
    if (validate(value)) return [];
    return (validate.errors ?? []).map((e) => ({ where, message: `${e.instancePath || '/'} ${e.message}` }));
  };
}

export async function validateCatalog(catalog: Catalog, schemaDir = SCHEMA_DIR): Promise<ValidationIssue[]> {
  const check = await createSchemaValidator(schemaDir);
  const issues: ValidationIssue[] = [];
  for (const [key, schema] of Object.entries(RECORD_SCHEMAS)) {
    for (const record of catalog[key as keyof typeof RECORD_SCHEMAS]) {
      issues.push(...check(schema, record, `${key}/${record.id}`));
    }
  }
  issues.push(...check('vocabulary', catalog.vocabulary, 'vocabulary'));
  issues.push(...check('sports-assumptions', catalog.assumptions, 'sports-assumptions'));
  issues.push(...check('translation-review', catalog.review, 'translations/review'));
  issues.push(...check('sports-mapping', catalog.sportsMapping, 'sources/sports/mapping'));
  issues.push(...check('reference-sources', catalog.provenance.references, 'sources/references'));
  if (issues.length) return issues; // reference checks assume well-formed records
  issues.push(...checkReferences(catalog));
  issues.push(...checkCompositions(catalog));
  issues.push(...checkSources(catalog));
  issues.push(...checkTranslations(catalog));
  return issues;
}

function checkCompositions(catalog: Catalog): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const definitions = index(catalog.compositions, 'compositions', issues);
  const exercises = new Map(catalog.exercises.map((exercise) => [exercise.id, exercise]));
  const variants = new Map(catalog.variants.map((variant) => [variant.id, variant]));
  const equipment = new Set(catalog.equipment.map((item) => item.id));
  for (const definition of definitions.values()) {
    const where = `compositions/${definition.id}`;
    if (!exercises.has(definition.id)) issues.push({ where, message: 'unknown exercise' });
    const tuners = index(definition.tuners, where, issues);
    const condition = (owner: string, conditions: Condition[] | undefined) => {
      for (const condition of conditions ?? []) {
        const target = tuners.get(condition.tunerId);
        if (!target || target.type !== 'choice') issues.push({ where: owner, message: `condition needs choice tuner "${condition.tunerId}"` });
        else for (const value of condition.values) if (!target.options.some((option) => option.id === value)) issues.push({ where: owner, message: `unknown condition option "${value}"` });
      }
    };
    for (const tuner of tuners.values()) {
      condition(`${where}/${tuner.id}`, tuner.when);
      if (tuner.type === 'seconds' && tuner.category !== 'tempo') issues.push({ where, message: 'duration tuner must belong to Tempo' });
      if (tuner.type === 'kilograms' && tuner.category !== 'load') issues.push({ where, message: 'mass tuner must belong to Load' });
      if (tuner.type === 'choice') {
        const options = index(tuner.options, `${where}/${tuner.id}`, issues);
        if (tuner.default !== null && !options.has(tuner.default)) issues.push({ where, message: `unknown default for "${tuner.id}"` });
        if (tuner.emptyOption !== undefined && !options.has(tuner.emptyOption)) issues.push({ where, message: `unknown empty option for "${tuner.id}"` });
        for (const option of options.values()) {
          condition(`${where}/${tuner.id}/${option.id}`, option.requires);
          for (const id of option.equipmentIds ?? []) if (!equipment.has(id)) issues.push({ where, message: `unknown equipment "${id}"` });
        }
      }
    }
    const filters = index(definition.filters ?? [], `${where}/filters`, issues);
    for (const filter of filters.values()) {
      if (tuners.has(filter.id)) issues.push({ where, message: `filter and tuner share ID "${filter.id}"` });
      const options = index(filter.options, `${where}/filters/${filter.id}`, issues);
      for (const option of options.values()) for (const scope of option.matches) condition(`${where}/filters/${filter.id}/${option.id}`, scope);
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string) => {
      if (visiting.has(id)) { issues.push({ where, message: 'cyclic tuner applicability' }); return; }
      if (visited.has(id)) return;
      visiting.add(id);
      for (const dependency of tuners.get(id)?.when ?? []) visit(dependency.tunerId);
      visiting.delete(id);
      visited.add(id);
    };
    for (const id of tuners.keys()) visit(id);
    if (resolveConfiguration(definition, defaultSelections(definition)).problems.some((problem) => problem.kind !== 'missing')) issues.push({ where, message: 'incompatible default configuration' });
    const pairs = new Set<string>();
    const configurations = new Set<string>();
    for (const preset of definition.presets) {
      const variant = variants.get(preset.variantId);
      if (!variant || variant.exerciseId !== definition.id || variant.status !== 'active') issues.push({ where, message: `preset needs an active variant of this exercise: "${preset.variantId}"` });
      else if (!variant.setups.some((pair) => pair.setupId === preset.setupId)) issues.push({ where, message: `preset setup "${preset.setupId}" is not compatible with "${preset.variantId}"` });
      const key = `${preset.variantId}|${preset.setupId}`;
      if (pairs.has(key)) issues.push({ where, message: `duplicate preset "${key}"` });
      pairs.add(key);
      for (const [id, value] of Object.entries(preset.selections)) {
        const tuner = tuners.get(id);
        if (!tuner || tuner.type !== 'choice' || !tuner.options.some((option) => option.id === value)) issues.push({ where, message: `unknown preset selection "${id}=${value}"` });
      }
      for (const [id, value] of Object.entries(preset.filterValues ?? {})) {
        const option = filters.get(id)?.options.find((option) => option.id === value);
        if (!option) issues.push({ where, message: `unknown preset filter value "${id}=${value}"` });
        else if (!option.matches.some((scope) => scope.every((condition) => preset.selections[condition.tunerId] === undefined || condition.values.includes(preset.selections[condition.tunerId]!)))) issues.push({ where, message: `preset contradicts filter "${id}=${value}"` });
      }
      const result = resolveConfiguration(definition, preset.selections);
      if (result.problems.some((problem) => problem.kind !== 'missing')) issues.push({ where, message: `incompatible preset "${key}"` });
      if (result.permitted) {
        if (configurations.has(result.key)) issues.push({ where, message: `ambiguous preset configuration "${result.key}"` });
        configurations.add(result.key);
      }
    }
  }
  return issues;
}

function index<T extends { id: string }>(records: T[], kind: string, issues: ValidationIssue[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const record of records) {
    if (map.has(record.id)) issues.push({ where: `${kind}/${record.id}`, message: 'duplicate ID' });
    map.set(record.id, record);
  }
  return map;
}

function checkReferences(catalog: Catalog): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const exercises = index(catalog.exercises, 'exercises', issues);
  const variants = index(catalog.variants, 'variants', issues);
  const setups = index(catalog.setups, 'setups', issues);
  const equipment = index(catalog.equipment, 'equipment', issues);
  const composites = index(catalog.composites, 'composites', issues);
  const positions = index(catalog.positions, 'positions', issues);
  const v = catalog.vocabulary;
  const muscles = index(v.muscles, 'vocabulary/muscles', issues);
  const regions = index(v.regions, 'vocabulary/regions', issues);
  const executions = index(v.executions, 'vocabulary/executions', issues);
  const ranges = index(v.ranges, 'vocabulary/ranges', issues);
  const tags = index(v.tags, 'vocabulary/tags', issues);

  const ref = (where: string, what: string, id: string, map: Map<string, unknown>) => {
    if (!map.has(id)) issues.push({ where, message: `unknown ${what} "${id}"` });
  };
  const classified = (where: string, what: string, value: string, map: Map<string, unknown>) => {
    if (value !== 'unknown' && value !== 'inapplicable') ref(where, what, value, map);
  };
  const muscleList = (where: string, list: string[] | 'unknown' | undefined) => {
    if (Array.isArray(list)) for (const m of list) ref(where, 'muscle', m, muscles);
  };
  const replacements = (where: string, record: { replacedBy?: string[] }, map: Map<string, { status: string }>) => {
    for (const id of record.replacedBy ?? []) {
      ref(where, 'successor', id, map);
      if (map.get(id)?.status === 'deprecated') issues.push({ where, message: `successor "${id}" is itself deprecated` });
    }
  };

  for (const muscle of v.muscles) if (muscle.region) ref(`vocabulary/muscles/${muscle.id}`, 'region', muscle.region, regions);
  for (const range of v.ranges) for (const id of range.exerciseIds ?? []) ref(`vocabulary/ranges/${range.id}`, 'exercise', id, exercises);

  for (const e of catalog.exercises) {
    const where = `exercises/${e.id}`;
    for (const t of e.tags ?? []) ref(where, 'tag', t, tags);
    muscleList(where, e.primaryMuscles);
    muscleList(where, e.secondaryMuscles);
    replacements(where, e, exercises);
  }
  for (const position of catalog.positions) {
    const where = `positions/${position.id}`;
    for (const tag of position.tags) ref(where, 'tag', tag, tags);
    replacements(where, position, positions);
  }
  const variantsByExercise = new Map<string, Variant[]>();
  for (const variant of catalog.variants) {
    const where = `variants/${variant.id}`;
    ref(where, 'exercise', variant.exerciseId, exercises);
    variantsByExercise.set(variant.exerciseId, [...(variantsByExercise.get(variant.exerciseId) ?? []), variant]);
    classified(where, 'execution', variant.execution, executions);
    classified(where, 'range', variant.range, ranges);
    const range = ranges.get(variant.range);
    if (range?.exerciseIds && !range.exerciseIds.includes(variant.exerciseId)) {
      issues.push({ where, message: `range "${variant.range}" is not defined for exercise "${variant.exerciseId}"` });
    }
    for (const t of variant.tags ?? []) ref(where, 'tag', t, tags);
    muscleList(where, variant.primaryMuscles);
    muscleList(where, variant.secondaryMuscles);
    replacements(where, variant, variants);
    if (variant.unit !== 'reps' && variant.unit !== 'unknown' && variant.countBasis === 'bilateral') {
      issues.push({ where, message: 'bilateral repetition counting applies only to repetitions' });
    }
    const seen = new Set<string>();
    for (const pair of variant.setups) {
      ref(where, 'setup', pair.setupId, setups);
      if (seen.has(pair.setupId)) issues.push({ where, message: `duplicate compatible setup "${pair.setupId}"` });
      seen.add(pair.setupId);
      muscleList(`${where}/${pair.setupId}`, pair.primaryMuscles);
      muscleList(`${where}/${pair.setupId}`, pair.secondaryMuscles);
    }
  }
  for (const e of catalog.exercises) {
    if (e.status === 'active' && !variantsByExercise.get(e.id)?.some((x) => x.status === 'active')) {
      issues.push({ where: `exercises/${e.id}`, message: 'active exercise has no active movement variant' });
    }
  }
  for (const s of catalog.setups) {
    const where = `setups/${s.id}`;
    if (Array.isArray(s.equipment)) for (const id of s.equipment) ref(where, 'equipment', id, equipment);
    if (typeof s.resistance === 'object' && s.resistance.device && s.resistance.device !== 'unknown') {
      ref(where, 'resistance device', s.resistance.device, equipment);
      if (Array.isArray(s.equipment) && !s.equipment.includes(s.resistance.device)) {
        issues.push({ where, message: 'resistance device must also be listed as equipment' });
      }
    }
    replacements(where, s, setups);
  }
  for (const e of catalog.equipment) replacements(`equipment/${e.id}`, e, equipment);
  for (const c of catalog.composites) {
    const where = `composites/${c.id}`;
    replacements(where, c, composites);
    c.stations.forEach((station, i) => {
      const variant = variants.get(station.variantId);
      if (!variant) return ref(`${where}/stations/${i}`, 'variant', station.variantId, variants);
      if (!variant.setups.some((p) => p.setupId === station.setupId)) {
        issues.push({ where: `${where}/stations/${i}`, message: `setup "${station.setupId}" is not a compatible setup of "${variant.id}"` });
      }
    });
  }
  const sportsIds = new Set<string>();
  for (const entry of catalog.sportsMapping.entries) {
    const where = `sources/sports/mapping/${entry.sportsId}`;
    if (sportsIds.has(entry.sportsId)) issues.push({ where, message: 'duplicate Sports ID' });
    sportsIds.add(entry.sportsId);
    if (entry.status === 'mapped' && entry.targets.length === 0 && !entry.composite) issues.push({ where, message: 'mapped entry has no target' });
    if (entry.composite) ref(where, 'composite', entry.composite, composites);
    for (const target of entry.targets) {
      const variant = variants.get(target.variantId);
      if (!variant) ref(where, 'variant', target.variantId, variants);
      else if (!variant.setups.some((p) => p.setupId === target.setupId)) {
        issues.push({ where, message: `setup "${target.setupId}" is not compatible with "${target.variantId}"` });
      }
    }
  }
  const pairs = new Set<string>();
  for (const entry of catalog.assumptions.entries) {
    const where = `sports-assumptions/${entry.variantId}/${entry.setupId ?? '*'}`;
    const variant = variants.get(entry.variantId);
    if (!variant) {
      ref(where, 'variant', entry.variantId, variants);
      continue;
    }
    if (entry.setupId && !variant.setups.some((p) => p.setupId === entry.setupId)) {
      issues.push({ where, message: `setup "${entry.setupId}" is not compatible with "${variant.id}"` });
    }
    const key = `${entry.variantId}|${entry.setupId}`;
    if (pairs.has(key)) issues.push({ where, message: 'duplicate assumption entry' });
    pairs.add(key);
    for (const value of [entry.defaultDifficulty, entry.weightFactor]) {
      if (value !== null && !Number.isFinite(value)) issues.push({ where, message: 'non-finite coefficient' });
    }
  }
  return issues;
}

function checkSources(catalog: Catalog): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const sourceIds = new Set(catalog.provenance.importMappings.map((entry) => entry.sourceId));
  const references = index(catalog.provenance.references, 'sources/references', issues);
  for (const id of references.keys()) if (id === 'free-exercise-db' || id === 'sports') issues.push({ where: `sources/references/${id}`, message: 'source ID is reserved' });
  const all = [...catalog.positions, ...catalog.exercises, ...catalog.variants, ...catalog.setups, ...catalog.equipment, ...catalog.composites, ...catalog.compositions];
  for (const record of all) {
    for (const ref of record.sources) {
      if (ref.source === 'free-exercise-db' && !sourceIds.has(ref.sourceId)) {
        issues.push({ where: record.id, message: `unknown source ID "${ref.sourceId}" (IDs are case-sensitive)` });
      }
      if (ref.source === 'free-exercise-db' || ref.source === 'sports') continue;
      const source = references.get(ref.source);
      if (!source) issues.push({ where: record.id, message: `unknown reference source "${ref.source}"` });
      else if (ref.revision !== source.revision) issues.push({ where: record.id, message: `reference revision must match "${source.revision}"` });
    }
  }
  return issues;
}

const LOCALIZED_FIELDS = ['name', 'description'] as const;

/** German on catalogue records must be wording the user approved in the review manifest. */
function checkTranslations(catalog: Catalog): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const approved = new Map<string, ReviewEntry>();
  const targets = new Set<string>();
  if (catalog.compositions.some(c => c.id + '/' === SHARED_PREFIX)) {
    issues.push({ where: 'compositions', message: 'shared is reserved for common tuner labels' });
  }
  for (const batch of catalog.review.batches) {
    const batchTargets = new Set(batch.entries.map((e) => e.target));
    if (batch.kind === 'entries' && batchTargets.size > 10) {
      issues.push({ where: `translations/${batch.id}`, message: 'a review batch covers at most ten entries' });
    }
    if (batch.status === 'approved' && !batch.approvedOn) {
      issues.push({ where: `translations/${batch.id}`, message: 'approved batch needs approvedOn and the approval reference' });
    }
    for (const entry of batch.entries) {
      if (batch.status === 'approved') approved.set(`${entry.target}#${entry.field}`, entry);
    }
  }
  for (const entry of approved.values()) {
    if (!entry.target.startsWith(SHARED_TARGET)) continue;
    const id = entry.target.slice('composition:'.length);
    if (entry.field !== 'name' || entry.en !== sharedEnglish(id) || !entry.de.trim()) {
      issues.push({ where: entry.target, message: 'unknown or outdated shared tuner translation' });
    }
  }
  const kinds = {
    position: catalog.positions,
    exercise: catalog.exercises,
    variant: catalog.variants,
    // Setup names are generated from approved equipment names.
    equipment: catalog.equipment,
    composite: catalog.composites,
    composition: catalog.compositions.flatMap(compositionTexts),
  } as const;
  for (const [kind, records] of Object.entries(kinds)) {
    for (const record of records) {
      const target = `${kind}:${record.id}`;
      targets.add(target);
      for (const field of LOCALIZED_FIELDS) {
        const text = record[field] as LocalizedText | undefined;
        for (const locale of Object.keys(text ?? {})) {
          if (!(LOCALES as readonly string[]).includes(locale)) issues.push({ where: target, message: `unsupported locale "${locale}"` });
        }
        if (!text?.de) continue;
        const entry = approved.get(`${target}#${field}`);
        if (!entry) issues.push({ where: target, message: `German ${field} has no approved review entry` });
        else if (entry.de !== text.de || entry.en !== text.en) {
          issues.push({ where: target, message: `German ${field} differs from the approved wording; request a new review` });
        }
      }
    }
  }
  for (const core of catalog.review.coreSet) {
    if (!targets.has(core.target)) issues.push({ where: 'translations/coreSet', message: `unknown target "${core.target}"` });
  }
  return issues;
}

/** Published IDs must stay resolvable: every ID in a retained release exists now. */
export function checkRetainedIds(catalog: Catalog, released: Record<string, Set<string>>): ValidationIssue[] {
  const current: Record<string, Set<string>> = {
    positions: new Set(catalog.positions.map((r) => r.id)),
    exercises: new Set(catalog.exercises.map((r) => r.id)),
    variants: new Set(catalog.variants.map((r) => r.id)),
    setups: new Set(catalog.setups.map((r) => r.id)),
    equipment: new Set(catalog.equipment.map((r) => r.id)),
    composites: new Set(catalog.composites.map((r) => r.id)),
    compositions: new Set(catalog.compositions.map((r) => r.id)),
  };
  const issues: ValidationIssue[] = [];
  for (const [kind, ids] of Object.entries(released)) {
    for (const id of ids) {
      if (!current[kind]?.has(id)) {
        issues.push({ where: `${kind}/${id}`, message: 'published ID was removed; retire it with status "deprecated" and replacedBy' });
      }
    }
  }
  return issues;
}
