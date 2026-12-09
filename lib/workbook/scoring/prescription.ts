import { fail, LIMITS, type Prescription } from './types.ts';

export const CAL_INTERVALS_NAME = 'Cal-Intervals';
export const CAL_INTERVALS_ROUNDS = 5;

/** Parse the declared compact grammar once; unsupported prose is never skipped. */
export function parsePrescription(text: string, location: string): Prescription[] {
  if (text.length > LIMITS.text) fail(location, "plan_limit");
  const groups = new Set<string>();
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    if (line.trim() === CAL_INTERVALS_NAME) line = `${CAL_INTERVALS_NAME}: ${CAL_INTERVALS_ROUNDS} rounds`;
    const match = /^\s*(?:([A-Z])\)\s*)?(.+?):\s*(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*)\s*(.*?)\s*$/.exec(line);
    if (!match) return fail(location, "unsupported_prescription");
    const label = match[2]!.trim(), hint = match[5]!.trim(), count = Number(match[3] ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > LIMITS.sets) fail(location, "invalid_sets");
    const amounts = match[4]!.split('/').map((value) => Number(value.trim().replace(',', '.')));
    if (amounts.some((amount) => !Number.isFinite(amount) || amount <= 0)) fail(location, "invalid_target");
    if (amounts.length > 1 && match[3] !== undefined) fail(location, "ambiguous_target");
    const targets = amounts.length > 1 ? amounts : Array.from({ length: count }, () => amounts[0]!);
    if (targets.length > LIMITS.sets) fail(location, "invalid_sets");
    const group = match[1] ?? label;
    if (!group || groups.has(group)) fail(location, "invalid_group");
    groups.add(group);
    if(!Number.isFinite(targets.reduce((sum,value)=>sum+value,0)))fail(location, "invalid_target");
    return { group, label, targets, ...(hint ? { unitHint:hint } : {}) };
  });
}
