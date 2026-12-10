import { canonical } from './labels.ts';
import { dailyHeaderIndex, firstDailyDataRow } from './daily-layout.ts';
import type { ScoringPlan } from './types.ts';

export const SCORING_EXERCISE_SLOTS = 6;
export const SCORING_SPACER_ROWS = 1;

export function scoringBlock(dailyRow: number, slots = SCORING_EXERCISE_SLOTS, firstDataRow = 3) {
  const first = 3 + (dailyRow - firstDataRow) * (slots + SCORING_SPACER_ROWS);
  return { first, last: first + slots - 1, end: first + slots + SCORING_SPACER_ROWS - 1 };
}

/** Reserve the same tracking positions even when a session leaves a slot unused. */
export function positionScoringPlan(plan: ScoringPlan): ScoringPlan {
  const starts = [...new Set([
    ...(plan.daily.values[dailyHeaderIndex(plan.daily)] ?? []).flatMap((value, col) => {
      const header = canonical(value);
      return header === '1' || header === 'Rounds' || /^.+ (?:1|rounds) result$/.test(header) ? [col] : [];
    }),
    ...plan.rows.map(row => row.results[0]!),
  ])].sort((a, b) => a - b);
  const slots = Math.max(SCORING_EXERCISE_SLOTS, starts.length);
  return {
    ...plan,
    rows: plan.rows.map(row => ({ ...row, row: scoringBlock(row.dailyRow, slots,firstDailyDataRow(plan.daily)).first + starts.indexOf(row.results[0]!) })),
    sessions: plan.sessions.map(session => {
      const { first, last } = scoringBlock(session.dailyRow, slots,firstDailyDataRow(plan.daily));
      return { ...session, first, last };
    }),
  };
}
