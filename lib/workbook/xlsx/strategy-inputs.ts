import { column, LIMITS } from "../scoring/types.ts";
import type { Sheet, XlsxPackage } from "./package.ts";
import { idColumn, invalidMetadata, localId, nextLocalId } from "./strategy-local.ts";
import { targetsIndex } from "./strategy-phases.ts";
import { applyStrategyUnit } from "./strategy-unit.ts";
import { readLinkedStrategy } from "./strategy.ts";

const messages = {
  de: {
    number: "Positive ganze Zahl eingeben.",
    weight: "Zusatzgewicht als Zahl ab 0 eingeben oder leer lassen.",
    sets: "Sätze von 1 bis " + LIMITS.sets + " eingeben.",
    missing: "Angabe fehlt oder ist ungültig",
    weeks: "Wochenzahl mindestens",
    duplicate: "Ungültige oder doppelte Übungs-ID.",
  },
  en: {
    number: "Enter a positive whole number.",
    weight: "Enter a non-negative added weight or leave blank.",
    sets: "Enter 1 to " + LIMITS.sets + " sets.",
    missing: "Missing or invalid value",
    weeks: "Minimum weeks",
    duplicate: "Invalid or duplicate exercise ID.",
  },
};

export function checkPlanInputs(book: XlsxPackage, strategy: Sheet, library: Sheet) {
  const de = strategy.name === "Strategie";
  const text = messages[de ? "de" : "en"];
  const issues: string[] = [];
  const first = targetsIndex(strategy);
  const ids = new Set(library.values.slice(2).map(row => String(row[idColumn] ?? "")));
  const seen = new Set<string>();
  let stages = 1;
  for (const [i, row] of library.values.entries()) {
    if (i < 2 || !row[0]) continue;
    const where = (col: number) => library.name + "!" + column(col) + (i + 1);
    // Earlier drafts left L empty for unmatched names.
    const id = String(row[idColumn] || nextLocalId(String(row[0]), ids));
    if (!row[idColumn] && !library.formulas?.[i]?.[idColumn]) book.set(library, i + 1, idColumn, id);
    const local = localId.test(id);
    if ((!local && !/^catalog:[^|]+\|[^|]+$/.test(id)) || seen.has(id))
      issues.push(where(idColumn) + " · " + text.duplicate);
    seen.add(id);
    if (Number.isSafeInteger(row[10])) stages = Math.max(stages, Number(row[10]));
    for (const col of invalidMetadata(row, local))
      issues.push(where(col) + " · " + row[0] + " · " + text.missing + " (" + library.values[1]![col] + ")");
  }
  const weeks = Number(strategy.values[2]?.[8]);
  if (!Number.isSafeInteger(weeks) || weeks < stages)
    issues.push(strategy.name + "!I3 · " + text.weeks + " " + stages);
  for (let i = first + 1; i < strategy.values.length; i++) {
    const formulas = strategy.formulas?.[i];
    if (!/^=\$A\$\d+$/.test(formulas?.[0] ?? "") || !/!\$A\$\d+$/.test(formulas?.[2] ?? "")) continue;
    const weight = strategy.values[i]?.[7];
    if (weight != null && (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0))
      issues.push(strategy.name + "!H" + (i + 1) + " · " + text.weight);
    for (const col of [3, 4, 5]) {
      const value = strategy.values[i]?.[col];
      if (!Number.isSafeInteger(value) || Number(value) < 1 || (col === 3 && Number(value) > LIMITS.sets))
        issues.push(strategy.name + "!" + column(col) + (i + 1) + " · " + (col === 3 ? text.sets : text.number));
    }
  }
  function check<T>(run: () => T) {
    try { return run(); }
    catch (error) {
      if (!(error instanceof Error)) throw error;
      issues.push(error.message);
    }
  }
  const unit = check(() => applyStrategyUnit(book, strategy, library));
  const linked = check(() => readLinkedStrategy(book, strategy, library, issues));
  if (!linked || !unit || issues.length) throw new Error(issues.join("\n"));
  return { ...linked, unit };
}
