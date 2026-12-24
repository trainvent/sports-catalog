import { column, normalize } from "../scoring/types.ts";
import { range } from "./library-tables.ts";
import type { Sheet, Table, XlsxPackage } from "./package.ts";

function rows(table: Table) {
  const { first, last, col, end } = range(table);
  return table.sheet.values
    .slice(first, last)
    .map((row, i) => ({
      values: row.slice(col, end + 1),
      at: (offset: number) => table.sheet.name + "!" + column(col + offset) + (first + i + 1),
    }))
    .filter(({ values }) => values.some((value) => value != null && value !== ""));
}

export function readCircuits(book: XlsxPackage, library: Sheet, collected?: string[]) {
  const header = book.tables.find((t) => t.name === "StrategyCircuit");
  const stations = book.tables.find((t) => t.name === "StrategyCircuitStations");
  const names = new Map<string, string>();
  if (!header && !stations) return names;
  if (header?.sheet !== library || stations?.sheet !== library)
    throw new Error("Missing circuit table in Library.");
  const plans = rows(header);
  const items = rows(stations);
  const legacy = stations.headers.length === 5;
  if ((legacy && plans.length > 1) || (!legacy && stations.headers.length !== 6))
    throw new Error("Use a Workout ID column for circuit stations.");
  const progress = new Map<string, { work: number; count: number }>();
  const issues: string[] = [];
  const text = (value: unknown) => typeof value === "string" && value.trim();
  const positive = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;
  for (const { values, at } of plans) {
    const [id, name, rounds, work, rest] = values;
    const valid = [text(id), text(name), positive(rounds), positive(work), Number.isSafeInteger(rest) && Number(rest) >= 0];
    valid.forEach((ok, col) => {
      if (!ok) issues.push(at(col) + ": check circuit " + header.headers[col]);
    });
    if (!text(id)) continue;
    const key = normalize(String(id));
    if (names.has(key)) issues.push(at(0) + ": duplicate circuit ID " + id);
    names.set(key, String(name).trim());
    progress.set(key, { work: Number(work), count: 0 });
  }
  for (const { values, at } of items) {
    const [id, number, exercise, target, unit] = legacy ? [plans[0]?.values[0], ...values] : values;
    const circuit = progress.get(normalize(String(id ?? "")));
    if (!circuit) issues.push(at(0) + ": unknown circuit ID.");
    else circuit.count++;
    const valid = [
      circuit ? number === circuit.count : positive(number),
      text(exercise),
      positive(target) && !(unit === "s" && circuit && Number(target) > circuit.work),
      ["Wdh.", "reps", "s"].includes(String(unit)),
    ];
    valid.forEach((ok, i) => {
      const col = legacy ? i : i + 1;
      if (!ok) issues.push(at(col) + ": check circuit station " + stations.headers[col]);
    });
  }
  for (const plan of plans) {
    const id = normalize(String(plan.values[0]));
    if (progress.get(id)?.count === 0) issues.push(plan.at(0) + ": missing stations for circuit " + id);
  }
  if (collected) collected.push(...issues);
  else if (issues.length) throw new Error(issues.join("\n"));
  return names;
}
