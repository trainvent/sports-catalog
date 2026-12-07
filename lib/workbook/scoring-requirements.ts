import type { WorkbookIssue } from './request.ts';
import type { WorkbookPreparation } from './prepare.ts';

/** Scoring needs explicit coefficients, including an explicit zero factor. */
export function scoringRequirements(preparation: WorkbookPreparation): WorkbookIssue[] {
  return preparation.exercises.flatMap((exercise) => {
    const source = exercise.source;
    const missing = [
      !source || source.unit === 'unknown' ? 'unit' : null,
      source?.planning.defaultDifficulty == null ? 'defaultDifficulty' : null,
      source?.planning.weightFactor == null ? 'weightFactor' : null,
    ].filter((field) => field !== null);
    return missing.length ? [{ location: exercise.key, code: 'missing_scoring_data', severity: 'error' as const,
      message: `Scoring requires: ${missing.join(', ')}.` }] : [];
  });
}
