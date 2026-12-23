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

export function readCircuit(book: XlsxPackage, library: Sheet) {
  const header = book.tables.find((t) => t.name === "StrategyCircuit");
  const stations = book.tables.find((t) => t.name === "StrategyCircuitStations");
  if (!header && !stations) return;
  if (header?.sheet !== library || stations?.sheet !== library)
    throw new Error("Missing circuit table in Library.");
  const plans = rows(header);
  const items = rows(stations);
  if (!plans.length && !items.length) return;
  if (plans.length !== 1 || !items.length) throw new Error("Provide one circuit and its stations.");
  const [id, name, rounds, work, rest] = plans[0]!;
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
  items.forEach(([number, exercise, target, unit], index) => {
    if (
      number !== index + 1 ||
      typeof exercise !== "string" ||
      !exercise.trim() ||
      !Number.isSafeInteger(target) ||
      Number(target) < 1 ||
      !["Wdh.", "reps", "s"].includes(String(unit)) ||
      (unit === "s" && Number(target) > Number(work))
    )
      throw new Error("Check circuit station " + (index + 1) + ": number, exercise, target and unit.");
  });
  return { id: normalize(id), name: name.trim() };
}
