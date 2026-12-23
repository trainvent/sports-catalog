import { resolveWorkbookConfiguration, resolveWorkbookPair, type ResolvedWorkbookExercise, type WorkbookCatalog } from '../audit/workbook-coverage.ts';
import { resolveConfiguration, type Selections } from '../model/composition.ts';
import { validateWorkbookRequest, WORKBOOK_LIMITS, type WorkbookExerciseReference, type WorkbookIssue, type WorkbookRequest, type WorkbookStation } from './request.ts';
import { workbookChoice, workbookText } from './localization.ts';
import { workbookExerciseName } from './display-names.ts';
import contract from '../../contracts/library-v2.json' with { type: 'json' };

export const WORKBOOK_VERSIONS = { request: 1, libraryContract: contract.version, template: contract.template, generator: '2.0.0', calculations: 'none' } as const;
export interface PreparedExercise {
  key: string;
  exerciseId: string;
  variantId: string | null;
  setupId: string | null;
  configurationKey: string | null;
  selections: Selections | null;
  name: string;
  setupName: string;
  equipmentIds: string[] | 'unknown';
  source: ResolvedWorkbookExercise | null;
  display: { unit: string; force: string; primaryMuscles: string; secondaryMuscles: string; instructions: string };
}
export interface PreparedStation { workoutKey: string; index: number; exerciseKey: string; prescription: WorkbookStation; rounds?: number }
export interface WorkbookPreparation {
  ok: boolean;
  request: WorkbookRequest | null;
  issues: WorkbookIssue[];
  exercises: PreparedExercise[];
  stations: PreparedStation[];
  versions: typeof WORKBOOK_VERSIONS & { catalogRelease: string; catalogSchema: string; assumptions: string; levelMapping: string };
}
const MESSAGES: Record<string, string> = {
  missing_variant: 'The variant was not found.', deprecated_variant: 'The variant has been retired.', missing_exercise: 'The exercise was not found.', deprecated_exercise: 'The exercise has been retired.',
  missing_setup: 'The setup was not found.', deprecated_setup: 'The setup has been retired.', unsupported_setup: 'This variant does not support the requested setup.', missing_composition: 'This exercise has no configuration definition.',
  invalid_configuration: 'Choose a complete compatible configuration.', ambiguous_evidence: 'Several source presets match this configuration. Choose an exact variant and setup.',
};

export function prepareWorkbook(catalog: WorkbookCatalog, input: unknown, existingVariantIds: ReadonlySet<string> = new Set()): WorkbookPreparation {
  const validation = validateWorkbookRequest(input);
  const issues = [...validation.issues];
  const exercises: PreparedExercise[] = [];
  const stations: PreparedStation[] = [];
  const versions = { ...WORKBOOK_VERSIONS, catalogRelease: catalog.release, catalogSchema: catalog.schemaVersion, assumptions: catalog.sportsAssumptions.profileVersion, levelMapping: catalog.sportsAssumptions.levelMapping.version };
  const result = () => ({ ok: !issues.some((issue) => issue.severity === 'error'), request: validation.request, issues, exercises, stations, versions });
  const issue = (location: string, code: string, message: string, severity: WorkbookIssue['severity'] = 'error') => issues.push({ location, code, message, severity });
  if (!validation.request) return result();
  const request = validation.request;
  const language = request.language;
  const labels = (source: ResolvedWorkbookExercise | null) => {
    const muscles = (value: string[] | 'unknown' | undefined) => Array.isArray(value) ? value.length ? value.map((id) => {
      if (language === 'en') return id;
      const term = catalog.vocabulary?.muscles.find((entry) => entry.id === id);
      return term ? workbookText(term.name, language) : id;
    }).join(', ') : workbookChoice('none', language) : 'unknown';
    const force = source?.metadata.force;
    const sourceForce = source ? catalog.exercises.find((exercise) => exercise.id === source.exerciseId)?.sourceForce : undefined;
    const dynamic = force?.dynamic ?? (['pull', 'push', 'mixed'].includes(sourceForce ?? '') ? sourceForce : null);
    const steps = source?.instructions?.[language] ?? source?.instructions?.en;
    return {
      unit: workbookChoice(source?.unit ?? 'unknown', language),
      force: force ? [dynamic, force.static === true ? 'static' : null].filter((value): value is string => value != null).map((value) => workbookChoice(value, language)).join(', ') || 'unknown' : 'unknown',
      primaryMuscles: muscles(source?.metadata.primaryMuscles.value), secondaryMuscles: muscles(source?.metadata.secondaryMuscles.value),
      instructions: steps ? steps.length ? steps.join('\n') : 'none' : 'unknown',
    };
  };
  if (request.catalogRelease !== catalog.release) { issue('catalogRelease', 'release_mismatch', 'The loaded catalogue does not match the requested release.'); return result(); }
  if (catalog.apiVersion !== 'v1' || !/^1\./.test(catalog.schemaVersion)) { issue('catalogRelease', 'unsupported_catalogue', 'This catalogue format is not supported.'); return result(); }
  const equipment = (id: string) => catalog.setups.find(setup => setup.id === id)?.equipment ?? 'unknown';
  const keys = new Map<string, PreparedExercise>();
  const definitions = new Map<string, PreparedExercise>();
  const select = (reference: WorkbookExerciseReference, location: string): PreparedExercise | null => {
    let prepared: PreparedExercise;
    if ('variantId' in reference) {
      const resolved = resolveWorkbookPair(catalog, reference, language, existingVariantIds);
      if (resolved.status === 'invalid') {
        for (const error of resolved.issues) issue(location, error.code, `${MESSAGES[error.code]}${error.replacements?.length ? ` Replacements: ${error.replacements.join(', ')}.` : ''}`);
        return null;
      }
      const source = resolved.row;
      prepared = { key: `${contract.idPrefix}${source.key}`, exerciseId: source.exerciseId, variantId: source.variantId, setupId: source.setupId, equipmentIds: equipment(source.setupId), configurationKey: null, selections: null, name: workbookExerciseName(source, language), setupName: workbookText(source.setupName, language), source, display: labels(source) };
    } else {
      const exercise = catalog.exercises.find((entry) => entry.id === reference.exerciseId);
      if (!exercise || exercise.status !== 'active') { issue(location, exercise ? 'deprecated_exercise' : 'missing_exercise', exercise ? 'The exercise has been retired. Choose its replacement explicitly.' : 'The exercise was not found.'); return null; }
      const definition = catalog.compositions?.find((entry) => entry.id === reference.exerciseId);
      if (definition && Object.keys(reference.selections).some((key) => !definition.tuners.some((tuner) => tuner.id === key))) { issue(`${location}.selections`, 'unknown_selection', 'This configuration includes an unknown setting.'); return null; }
      const resolved = resolveWorkbookConfiguration(catalog, reference.exerciseId, reference.selections, language);
      if (resolved.status === 'invalid') { for (const error of resolved.issues) issue(`${location}.selections.${error.id}`, error.code, MESSAGES[error.code] ?? 'This configuration is not supported.'); return null; }
      const source = resolved.status === 'resolved' ? resolved.row : null;
      let equipmentIds: PreparedExercise['equipmentIds'] = source ? equipment(source.setupId) : 'unknown';
      let setupName = source ? workbookText(source.setupName, language) : 'unknown';
      if (!source && definition) {
        const configuration = resolveConfiguration(definition, reference.selections);
        const apparatus: string[] = []; let known = false; let unknown = false;
        for (const tuner of configuration.activeTuners) if (tuner.type === 'choice') {
          const option = tuner.options.find((entry) => entry.id === configuration.selections[tuner.id]);
          if (option?.equipmentIds !== undefined) { known = true; for (const id of option.equipmentIds) apparatus.push(id); }
          else if (tuner.category === 'equipment') unknown = true;
        }
        if (known && !unknown) {
          equipmentIds = apparatus;
          setupName = apparatus.length ? apparatus.join(', ') : 'No equipment';
        }
      }
      prepared = { key: `${contract.idPrefix}${resolved.key}`, exerciseId: exercise.id, variantId: source?.variantId ?? null, setupId: source?.setupId ?? null, configurationKey: resolved.key, selections: resolved.selections, name: source ? workbookExerciseName(source, language) : workbookText(exercise.name, language), setupName, equipmentIds, source, display: labels(source) };
      if (!source) issue(location, 'unverified_configuration', 'This permitted configuration has no exact source preset. Its metadata remains unknown.', 'warning');
    }
    const prior = definitions.get(prepared.key);
    if (prior) {
      const masses = catalog.compositions?.find(definition => definition.id === prepared.exerciseId)?.tuners.filter(tuner => tuner.type === 'kilograms') ?? [];
      if (masses.some(tuner => (prior.selections?.[tuner.id] ?? null) !== (prepared.selections?.[tuner.id] ?? null))) issue(location, 'conflicting_weight', 'Select one weight for each exercise configuration in a Library export.');
      return prior;
    }
    definitions.set(prepared.key, prepared); exercises.push(prepared);
    if (prepared.source?.gaps.length) issue(location, 'missing_metadata', `Unavailable metadata: ${prepared.source.gaps.map((gap) => gap.field).join(', ')}.`, 'warning');
    if (prepared.source && Object.values(prepared.source.review).some((status) => status !== 'reviewed')) issue(location, 'unreviewed_metadata', 'Some source facts have not been reviewed.', 'warning');
    return prepared;
  };
  for (const [index, reference] of request.exercises.entries()) {
    const prepared = select(reference, `exercises[${index}]`);
    if (prepared) keys.set(reference.key, prepared);
  }
  for (const [index, workout] of request.workouts.entries()) {
    const at = `workouts[${index}]`;
    if ('compositeId' in workout) {
      const composite = catalog.composites?.find((entry) => entry.id === workout.compositeId);
      if (!composite || composite.status !== 'active') { issue(`${at}.compositeId`, 'invalid_composite', 'Choose an active catalogue composite.'); continue; }
      if (composite.rounds !== 'per-session' && workout.rounds !== undefined && workout.rounds !== composite.rounds) { issue(`${at}.rounds`, 'fixed_rounds', 'This composite has a fixed round count.'); continue; }
      for (const [stationIndex, station] of composite.stations.entries()) {
        const prepared = select({ key: `${workout.key}-${stationIndex}`, variantId: station.variantId, setupId: station.setupId }, `${at}.stations[${stationIndex}]`);
        if (prepared) stations.push({ workoutKey: workout.key, index: stationIndex, exerciseKey: prepared.key, prescription: { exerciseKey: prepared.key, workSeconds: station.workSeconds, restSeconds: station.restSeconds }, rounds: workout.rounds ?? (typeof composite.rounds === 'number' ? composite.rounds : undefined) });
      }
    } else {
      for (const [stationIndex, station] of workout.stations.entries()) {
        const prepared = keys.get(station.exerciseKey);
        if (prepared) stations.push({ workoutKey: workout.key, index: stationIndex, exerciseKey: prepared.key, prescription: station, rounds: workout.rounds ?? 1 });
      }
    }
  }
  if (stations.length > WORKBOOK_LIMITS.stations) issue('workouts', 'request_limit', 'Expanded workouts exceed the station limit.');
  if (exercises.length > WORKBOOK_LIMITS.exercises) issue('exercises', 'request_limit', 'Expanded workouts exceed the exercise limit.');
  return result();
}
