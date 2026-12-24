import type { Sheet, XlsxPackage } from "./package.ts";

export function applyStrategyUnit(book: XlsxPackage, strategy: Sheet, library: Sheet) {
  const de = strategy.name === "Strategie";
  const label = de ? "Gewichtseinheit" : "Weight unit";
  const headers = de ? ["Minimale", "Maximale"] : ["Min", "Max"];
  const previous = (["kg", "lb"] as const).find(unit =>
    headers.every((name, i) => library.values[1]?.[14 + i] === name + " " + unit),
  );
  if (!previous) throw new Error(library.name + "!O2:P2: check equipment units.");
  const heading = strategy.values[1]?.[9];
  const unit = strategy.values[2]?.[9];
  if (heading == null && unit == null) return previous;
  if (heading !== label || (unit !== "kg" && unit !== "lb"))
    throw new Error(strategy.name + "!J3: choose kg or lb.");
  if (previous !== unit) {
    if (library.values.some((row, i) => i >= 2 && [14, 15].some(col =>
      (row[col] != null && row[col] !== "") || library.formulas?.[i]?.[col],
    )))
      throw new Error(strategy.name + "!J3: existing equipment limits in " + previous +
        ". Choose " + previous + " or clear the limits before switching units.");
    headers.forEach((name, i) => book.set(library, 2, 14 + i, name + " " + unit));
  }
  return unit;
}
