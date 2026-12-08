import type { Cell, ScoringPlan, ScoringRow, SessionRow } from "./types.ts";
const round = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;
export function exerciseValues(
  plan: ScoringPlan,
  row: ScoringRow,
): Record<string, Cell> {
  const d = row.definition,
    values = plan.daily.values[row.dailyRow - 1]!,
    target = row.targets.reduce((a, b) => a + b, 0);
  const results = row.results
    .map((c) => values[c])
    .filter((v): v is number => typeof v === "number");
  const result =
    row.done.some((c) => values[c] === true) && results.length
      ? results.reduce((a, b) => a + b, 0)
      : null;
  const load = row.weight === undefined ? undefined : values[row.weight],
    setup = row.setup === undefined ? undefined : values[row.setup];
  const kg = typeof load === "number" ? load : setup ? null : 0;
  const intensity =
    kg === null
      ? null
      : Math.min(
          10,
          kg < 0
            ? Number(d.difficulty) / (1 + Math.abs(kg) * Number(d.factor))
            : Number(d.difficulty) * (1 + kg * Number(d.factor)),
        );
  const sets = d.workout ? row.targets[0]! : row.targets.length,
    weight = kg === null ? null : sets * Number(d.multiplier ?? 1);
  const first = Number(/^[A-Z]+(\d+):/.exec(d.table.ref)![1]);
  return {
    A: values[plan.date] ?? null,
    B: values[plan.title] ?? "",
    C: d.id,
    D: plan.library.values[d.row - 1]?.[d.columns.Unit!] ?? d.unit,
    E: sets,
    F: d.workout
      ? 1
      : row.targets.every((n) => n === row.targets[0])
        ? row.targets[0]!
        : row.targets.join(" / "),
    G: target,
    H: result,
    I: result === null ? null : round((result / target) * 100),
    J: d.difficulty ?? null,
    K: kg,
    L: d.factor ?? null,
    M: intensity,
    N: weight,
    O: intensity === null || weight === null ? null : intensity * weight,
    P: d.row - first,
    Q: kg === null ? "Missing scoring data" : "OK",
  };
}
export function sessionValues(
  plan: ScoringPlan,
  session: SessionRow,
  rows: Map<number, Record<string, Cell>>,
): Record<string, Cell> {
  const selected = Array.from({ length: session.count }, (_, i) =>
    rows.get(session.first + i)!,
  );
  const metrics = selected
      .map((r) => r.I)
      .filter((v): v is number => typeof v === "number")
      .sort((a, b) => a - b),
    mid = Math.floor(metrics.length / 2);
  const complete = selected.every((r) => typeof r.O === "number"),
    weight = selected.reduce((sum, r) => sum + Number(r.N ?? 0), 0);
  return {
    S: plan.daily.values[session.dailyRow - 1]![plan.date] ?? null,
    T: plan.daily.values[session.dailyRow - 1]![plan.title] ?? "",
    U:
      complete && weight
        ? round(selected.reduce((sum, r) => sum + Number(r.O), 0) / weight)
        : null,
    V: metrics.length
      ? metrics.length % 2
        ? metrics[mid]!
        : (metrics[mid - 1]! + metrics[mid]!) / 2
      : null,
    W: metrics.length,
    X: session.count,
  };
}
