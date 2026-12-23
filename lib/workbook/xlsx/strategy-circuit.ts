import { normalize } from "../scoring/types.ts";
import { range } from "./library-tables.ts";
import type { Sheet, Table, XlsxPackage } from "./package.ts";

function rows(table: Table) {
  const { first, last, col, end } = range(table);
  return table.sheet.values
    .slice(first, last)
    .map((row) => row.slice(col, end + 1))
    .filter((row) => row.some((value) => value != null && value !== ""));
}

export function readCircuits(book: XlsxPackage, library: Sheet) {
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
  for (const [id, name, rounds, work, rest] of plans) {
    if (
      typeof id !== "string" ||
      !id.trim() ||
      typeof name !== "string" ||
      !name.trim() ||
      ![rounds, work, rest].every((n) => Number.isSafeInteger(n)) ||
      Number(rounds) < 1 ||
      Number(work) < 1 ||
      Number(rest) < 0
    )
      throw new Error("Check the circuit ID, name, rounds and interval durations.");
    const key = normalize(id);
    if (names.has(key)) throw new Error("Duplicate circuit ID " + id + ".");
    names.set(key, name.trim());
    progress.set(key, { work: Number(work), count: 0 });
  }
  for (const row of items) {
    const [id, number, exercise, target, unit] = legacy ? [plans[0]?.[0], ...row] : row;
    const circuit = progress.get(normalize(String(id ?? "")));
    if (!circuit) throw new Error("Unknown circuit ID for station " + number + ".");
    circuit.count++;
    if (
      number !== circuit.count ||
      typeof exercise !== "string" ||
      !exercise.trim() ||
      !Number.isSafeInteger(target) ||
      Number(target) < 1 ||
      !["Wdh.", "reps", "s"].includes(String(unit)) ||
      (unit === "s" && Number(target) > circuit.work)
    )
      throw new Error("Check circuit station " + id + "/" + circuit.count + ": number, exercise, target and unit.");
  }
  for (const [id, circuit] of progress)
    if (!circuit.count) throw new Error("Missing stations for circuit " + id + ".");
  return names;
}
