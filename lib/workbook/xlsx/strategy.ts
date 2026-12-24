import { writeWeekly } from "./strategy-weekly.ts";
import { applyStrategyUnit } from "./strategy-unit.ts";
import { targetsIndex, writeTargets } from "./strategy-phases.ts";
import { readCircuits } from "./strategy-circuit.ts";
import type { WorkbookCatalog } from "../../audit/workbook-coverage.ts";
import { movementLabels } from "../../model/movement.ts";
import { canonical, unit } from "../scoring/labels.ts";
import { normalize } from "../scoring/types.ts";
import { XlsxPackage, type Sheet } from "./package.ts";
import { completeLibrary } from "./library.ts";
import { range, resize, available } from "./library-tables.ts";
import { readStrategy, splitNames, type ExerciseGroup } from "./strategy-groups.ts";
import { resolveStrategyExercises } from "./strategy-catalog.ts";

const firstRow = 3;
const groupColumn = 9;
const stageColumn = 10;
const idColumn = 11;

const localId = /^local:[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const exerciseUnits = new Set(["reps", "seconds", "minutes", "metres", "per-side"]);
const maxDifficulty = 10;

function validateLocalExercise(cells: Sheet["values"][number], location: string) {
  const [, measure, pattern, difficulty, factor, seconds] = cells;
  if (
    !exerciseUnits.has(unit(measure)) ||
    !Object.values(movementLabels).some(({ en, de }) => pattern === en || pattern === de) ||
    typeof difficulty !== "number" || difficulty < 0 || difficulty > maxDifficulty ||
    typeof factor !== "number" || factor < 0 ||
    typeof seconds !== "number" || seconds <= 0 ||
    ![6, 7, 8].every((col) => typeof cells[col] === "string" && cells[col].trim())
  )
    throw new Error(location + ": incomplete local exercise. Check B–I, including seconds per unit.");
}

function existingGroups(library: Sheet) {
  let localCount = 0;
  const groups = new Map<string, ExerciseGroup>();
  const first = new Map<string, number>();
  const ids = new Set<string>();
  for (let row = firstRow; row <= library.values.length; row++) {
    const cells = library.values[row - 1] ?? [];
    const location = library.name + "!A" + row;
    if (library.formulas?.[row - 1]?.slice(0, idColumn + 1).some(Boolean))
      throw new Error(location + ": unexpected formula in the exercise library.");
    if (!cells.slice(0, idColumn + 1).some((v) => v != null && v !== "")) continue;
    const name = String(cells[groupColumn] ?? "").trim();
    const key = normalize(name);
    const stage = Number(cells[stageColumn]);
    const id = String(cells[idColumn] ?? "");
    const local = localId.test(id);
    const exercise = String(cells[0] ?? "").trim();
    if (
      !name ||
      !exercise ||
      (id && ((!local && !/^catalog:[^|]+\|[^|]+$/.test(id)) || ids.has(id))) ||
      !Number.isSafeInteger(stage) ||
      stage < 1 ||
      stage > library.values.length
    )
      throw new Error(location + ": incomplete or conflicting library entry.");
    if (local) {
      validateLocalExercise(cells, location);
      localCount++;
    }
    if (id) ids.add(id);
    const group = groups.get(key) ?? { name, exercises: [], location };
    if (group.exercises[stage - 1]) throw new Error(location + ": duplicate stage for " + name);
    group.exercises[stage - 1] = exercise;
    groups.set(key, group);
    if (stage === 1) first.set(key, row);
  }
  for (const group of groups.values()) {
    if (Array.from(group.exercises).some((value) => !value))
      throw new Error(group.location + ": missing stage for " + group.name);
  }
  return { groups, first, localCount };
}

function linkedDraft(strategy: Sheet, library: Sheet, existing: ReturnType<typeof existingGroups>) {
  const values = strategy.values.map((row) => row.slice());
  const formulas = strategy.formulas!.map((row) => row.slice());
  const stop = targetsIndex(strategy);
  for (const [index, row] of formulas.entries()) {
    if (index === stop) break;
    for (const col of [3, 6]) {
      const formula = row[col];
      if (!formula) continue;
      const location = strategy.name + "!" + (col === 6 ? "G" : "D") + (index + 1);
      const names = splitNames(String(values[index]?.[col] ?? ""), location);
      const definitions = names.map((name) => existing.groups.get(normalize(name)));
      const expected = referenceFormula(library, names.map(normalize), existing.first, col);
      if (definitions.some((g) => !g) || formula.replaceAll("'", "") !== expected.replaceAll("'", ""))
        throw new Error(location + ": inconsistent or stale group reference.");
      if (col === 6)
        values[index]![col] = definitions.map((g) => g!.name + ":\n" + g!.exercises.join("\n")).join("\n\n");
      row[col] = null;
    }
  }
  return { ...strategy, values, formulas };
}

function referenceFormula(library: Sheet, names: string[], first: Map<string, number>, col: number) {
  const separator = col === 6 ? "&CHAR(10)&" : '&", "&';
  return "=" + names.map((key) => "'" + library.name + "'!$J$" + first.get(key)).join(separator);
}

function openExercises(library: Sheet) {
  return library.values.flatMap((cells, i) =>
    i >= firstRow - 1 && cells[0] && !cells[idColumn]
      ? [{ location: library.name + "!A" + (i + 1), name: String(cells[0]) }]
      : [],
  );
}

export function readLinkedStrategy(book: XlsxPackage, strategy: Sheet, library: Sheet) {
  const existing = existingGroups(library);
  const open = openExercises(library);
  if (open.length) {
    const hint = library.name === "Übungsbibliothek"
      ? "Ergänze B bis I und eine eigene ID in L (z. B. local:meine_uebung) oder korrigiere den Namen und wiederhole den Katalogabgleich."
      : "Fill B through I and a local ID in L (e.g. local:my_exercise), or correct the name and rerun catalogue matching.";
    throw new Error(open.map(item => item.location + " · " + item.name).join("\n") + "\n" + hint);
  }
  const draft = linkedDraft(strategy, library, existing);
  return readStrategy(draft, readCircuits(book, library));
}

export type StrategyStep = "both" | "library" | "catalog";

export function completeStrategy(
  bytes: Uint8Array,
  catalog: WorkbookCatalog | undefined,
  choices?: Record<string, string>,
  step: StrategyStep = "both",
) {
  const book = new XlsxPackage(bytes);
  const table = book.tables.find((t) => t.name === "ExerciseArsenal");
  const de = table?.sheet.name === "Übungsbibliothek";
  const strategy = book.sheets.find((s) => s.name === (de ? "Strategie" : "Strategy"));
  if (
    !table ||
    !strategy ||
    table.sheet.name !== (de ? "Übungsbibliothek" : "Library") ||
    range(table).first !== 2 ||
    range(table).col !== 0 ||
    range(table).end !== idColumn ||
    canonical(table.headers[0]) !== "Exercise" ||
    canonical(table.headers[8]) !== "Required equipment" ||
    canonical(table.sheet.values[1]?.[13]) !== "Equipment" ||
    canonical(table.sheet.values[1]?.[16]) !== "Equipment ID" ||
    table.headers[groupColumn] !== (de ? "Übungsgruppe" : "Exercise group") ||
    table.headers[stageColumn] !== (de ? "Progressionsstufe" : "Progression stage") ||
    table.headers[idColumn] !== (de ? "Übungs-ID" : "Exercise ID") ||
    table.headers.some((header, i) => table.sheet.values[1]?.[i] !== header)
  )
    throw new Error("Use the Strategy starter workbook with an exercise group and progression stage.");
  const library = table.sheet;
  applyStrategyUnit(book, strategy, library);
  const existing = existingGroups(library);
  const refresh = existing.groups.size > 0;
  const { groups, links, partGroups } = readStrategy(
    refresh ? linkedDraft(strategy, library, existing) : strategy,
    readCircuits(book, library),
  );
  if (step === "catalog" && (!refresh || links.some(({ row, col }) => !strategy.formulas?.[row - 1]?.[col])))
    throw new Error("Build the linked exercise library before running the catalogue step.");
  const first = existing.first;
  if (refresh) {
    if (
      groups.size !== existing.groups.size ||
      [...groups].some(
        ([key, g]) => JSON.stringify(g.exercises) !== JSON.stringify(existing.groups.get(key)?.exercises),
      )
    )
      throw new Error("Existing library differs from the strategy. Check the group definitions.");
  } else {
    let row = firstRow;
    for (const [key, group] of groups) {
      first.set(key, row);
      for (const [index, name] of group.exercises.entries()) {
        if (!available(book, table, row))
          throw new Error(library.name + "!A" + row + ": row already occupied.");
        book.set(library, row, 0, name);
        book.set(library, row, groupColumn, group.name);
        book.set(library, row, stageColumn, index + 1);
        row++;
      }
    }
    if (row - 1 > range(table).last) resize(book, table, row - 1);
  }
  for (const { row, col, names, location } of links) {
    const display = names.map((key) => groups.get(key)!.name).join(col === 6 ? "\n" : ", ");
    const formula = referenceFormula(library, names, first, col);
    if (formula.length > 8192) throw new Error(location + ": too many group references for Excel.");
    book.set(strategy, row, col, display, formula);
  }
  let report;
  let unmatched: ReturnType<typeof openExercises> = [];
  if (step !== "library") {
    if (!catalog) throw new Error("Catalogue required.");
    const missing = [];
    for (let row = firstRow; row <= library.values.length; row++) {
      const cells = library.values[row - 1];
      if (!cells?.[0] || cells[idColumn]) continue;
      const group = groups.get(normalize(String(cells[groupColumn])))!;
      const location = refresh ? library.name + "!A" + row : group.location;
      missing.push({ row, name: String(cells[0]).trim(), group: group.name, location });
    }
    if (missing.length) {
      for (const entry of resolveStrategyExercises(catalog, missing, de ? "de" : "en", choices)) {
        book.set(library, entry.row, 0, entry.name);
        book.set(library, entry.row, idColumn, entry.id);
      }
    }
    unmatched = openExercises(library);
    report = completeLibrary(book, catalog, undefined, undefined);
    writeTargets(book, strategy, library, partGroups);
    if (strategy.values[1]?.[8]) writeWeekly(book, strategy, groups);
    if (report.refreshed + existing.localCount + unmatched.length !== [...groups.values()].reduce((count, group) => count + group.exercises.length, 0))
      throw new Error("Check the exercise table range. Some exercises were not refreshed.");
  }
  return {
    ok: true as const,
    bytes: book.save(),
    library: report,
    strategy: { groups: groups.size, references: links.length, refresh, ...(unmatched.length ? { unmatched } : {}) },
  };
}
