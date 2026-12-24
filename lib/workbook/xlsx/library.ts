import { movementLabels, patternHeader } from "../../model/movement-labels.ts";
import { equipmentWriter } from './equipment.ts';
import { isDynamicScoring } from './dynamic-scoring.ts';
import type { WorkbookCatalog } from "../../audit/workbook-coverage.ts";
import type { SportsMapping } from "../../model/types.ts";
import { prepareWorkbook, type PreparedExercise } from "../prepare.ts";
import { libraryCoreRowValues } from "../generate.ts";
import { LIBRARY_LAYOUTS } from "../localization.ts";
import { canonical, unit } from "../scoring/labels.ts";
import { XlsxPackage } from "./package.ts";
import { workbookAliases } from "../display-names.ts";
import { range, resize, available, provenance } from "./library-tables.ts";
import { planFixedWorkout, writeFixedWorkout } from "./workouts.ts";

export interface Choice {
  key: string;
  label: string;
  candidates: { id: string; name: string }[];
}
export class ReviewRequired extends Error {
  choices: Choice[];
  constructor(choices: Choice[]) {
    super("Choose the exact exercise and setup before continuing.");
    this.choices = choices;
  }
}
const correctedSetups = new Map([
  ["catalog:muscle-up-jumping|apparatus-unspecified", "straight-bar"],
  ["catalog:glute-ham-raise-natural|no-equipment", "ground-level-bar"],
  ["catalog:glute-ham-raise-natural|band-assisted", "ground-level-bar-band-assisted"],
]);

export function completeLibrary(
  book: XlsxPackage,
  catalog: WorkbookCatalog,
  mapping: SportsMapping | undefined,
  request: unknown,
  choices: Record<string, string> = {},
) {
  const table = book.tables.find((t) => t.name === "ExerciseArsenal");
  if (!table)
    throw new Error("The workbook needs an ExerciseArsenal Library table.");
  const lang = table.sheet.name === "Übungsbibliothek" ? "de" : "en",
    r = range(table),
    headers = table.headers.map(canonical),
    idCol = r.col + headers.indexOf("Exercise ID"),
    nameCol = r.col + headers.indexOf("Exercise");
  const pattern = table.headers.includes(patternHeader[lang]);
  const fields = LIBRARY_LAYOUTS[lang].headers.map((header, i) =>
    pattern && LIBRARY_LAYOUTS.en.headers[i] === "Force" ? patternHeader[lang] : header);
  const movements = new Map(catalog.exercises.map(e => [e.id, e.movement]));
  if (
    (pattern && table.headers.includes(LIBRARY_LAYOUTS[lang].headers[LIBRARY_LAYOUTS.en.headers.indexOf("Force")]!)) ||
    headers.indexOf("Exercise ID") < 0 ||
    headers.indexOf("Exercise") < 0 ||
    !fields.every(h => table.headers.includes(h)) ||
    new Set(headers).size !== headers.length
  )
    throw new Error("Use unique Library headers and include all required exercise fields.");
  const pending: Choice[] = [],
    prepared = new Map<string, PreparedExercise>(),
    aliases = new Map<string, Set<string>>(),
    replacements = new Map<string, string>(),
    refreshed: string[] = [];
  const requiredColumn = headers.indexOf('Required equipment');
  const equipment = equipmentWriter(book, table.sheet, catalog, lang);
  const secondsColumn = headers.indexOf('Seconds per unit');
  const keepDisplayNames=isDynamicScoring(book) || table.headers.includes(lang === 'de' ? 'Progressionsstufe' : 'Progression stage');
  const writeExercise = (exercise: PreparedExercise, row: number) => {
    const displayName=table.sheet.values[row-1]?.[nameCol];
    const unitColumn=r.col+headers.indexOf('Unit');
    const originalUnit=table.sheet.values[row-1]?.[unitColumn];
    const values = libraryCoreRowValues(exercise);
    if (pattern) {
      const primary = movements.get(exercise.exerciseId)?.primary;
      if (!primary || !Object.hasOwn(movementLabels, primary))
        throw new Error("Missing movement pattern for " + exercise.name + ". Use a current catalogue.");
      values[fields.indexOf(patternHeader[lang])] = movementLabels[primary][lang];
    }
    values.forEach((value, index) => book.set(table.sheet, row, r.col + table.headers.indexOf(fields[index]!), value));
    if(keepDisplayNames&&typeof displayName==='string'&&displayName.trim())book.set(table.sheet,row,nameCol,displayName);
    if(typeof originalUnit==='string'&&['Wdh.','s','m','Rd.'].includes(originalUnit)&&unit(originalUnit)===exercise.source?.unit)book.set(table.sheet,row,unitColumn,originalUnit);
    if (requiredColumn >= 0) book.set(table.sheet, row, r.col + requiredColumn, equipment.describe(exercise.equipmentIds));
    if (secondsColumn >= 0) book.set(table.sheet, row, r.col + secondsColumn, exercise.source?.planning.secondsPerUnit ?? null);
  };
  const get = (variantId: string, setupId: string, existing = false) => {
    const result = prepareWorkbook(catalog, {
      version: 1,
      catalogRelease: catalog.release,
      language: lang,
      exercises: [{ key: "selected", variantId, setupId }],
    }, existing ? new Set([variantId]) : undefined);
    if (!result.ok)
      throw new Error(result.issues.map((i) => i.message).join(" "));
    const exercise = result.exercises[0]!;
    prepared.set(exercise.key, exercise);
    return exercise;
  };
  const originalIds = new Set<string>();
  for (let row = r.first + 1; row <= r.last; row++) {
    const id = String(table.sheet.values[row - 1]?.[idCol] ?? "");
    if (!id) continue;
    if (originalIds.has(id))
      throw new Error("Library IDs must be unique before completion.");
    originalIds.add(id);
    const pair = /^catalog:([^|]+)\|([^|]+)$/.exec(id);
    const source = mapping?.entries.find((e) => e.sportsId === id);
    let exercise: PreparedExercise | undefined;
    if (pair) {
      const [, variant, setup] = pair;
      const corrected = correctedSetups.get(id);
      const available = corrected && catalog.variants.find(v => v.id === variant)?.setups.some(s => s.setupId === corrected);
      exercise = get(variant!, available ? corrected : setup!, true);
    }
    else if (source?.status === "mapped" && !source.composite) {
      const candidates = source.targets.map((t) => ({
        id: `catalog:${t.variantId}|${t.setupId}`,
        name: `${t.variantId} · ${t.setupId}`,
      }));
      const choice = choices[`library:${id}`];
      const selected = choice
        ? source.targets.find(
            (t) => `catalog:${t.variantId}|${t.setupId}` === choice,
          )
        : source.targets.length === 1
          ? source.targets[0]
          : undefined;
      if (!selected) {
        pending.push({ key: `library:${id}`, label: source.name, candidates });
        continue;
      }
      exercise = get(selected.variantId, selected.setupId);
    } else if (id.startsWith("catalog:")) {
      // Composed IDs require their explicit, versioned configuration request.
      continue;
    }
    if (!exercise) continue;
    replacements.set(id, exercise.key);
    const names =
      aliases.get(exercise.key) ?? new Set<string>(book.info.aliases[id] ?? []);
    names.add(id);
    if (
      !pair ||
      String(table.sheet.values[row - 1]?.[nameCol] ?? "") !== exercise.name
    )
      names.add(String(table.sheet.values[row - 1]?.[nameCol] ?? ""));
    for (const a of source?.aliases ?? []) names.add(a);
    aliases.set(exercise.key, names);
  }
  if (pending.length) throw new ReviewRequired(pending);
  if (request !== undefined) {
    const result = prepareWorkbook(catalog, request);
    if (!result.ok)
      throw new Error(result.issues.map((i) => i.message).join(" "));
    for (const e of result.exercises) {
      prepared.set(e.key, e);
      aliases.set(e.key, new Set([...(aliases.get(e.key) ?? []), e.name]));
    }
  }
  const workout = planFixedWorkout(book, catalog, request, lang, get);
  const written = new Set<string>();
  for (let row = r.first + 1; row <= r.last; row++) {
    const id = String(table.sheet.values[row - 1]?.[idCol] ?? ""),
      key = replacements.get(id) ?? id,
      e = prepared.get(key);
    if (!e) continue;
    if (written.has(key)) {
      for (let c = r.col; c <= r.end; c++) book.set(table.sheet, row, c, null);
      continue;
    }
    writeExercise(e, row);
    written.add(key);
    refreshed.push(key);
  }
  for (const [key, e] of prepared)
    if (!written.has(key)) {
      let row = r.first + 1;
      while (row <= range(table).last && !available(book, table, row)) row++;
      if (!available(book, table, row))
        throw new Error(
          "There is no free row below the Library. Make space before importing more exercises.",
        );
      if (row > range(table).last) resize(book, table, row);
      writeExercise(e, row);
      written.add(key);
      refreshed.push(key);
    }
  const records = [...prepared].map(([id, e]) => {
    const retainedAliases = workbookAliases(
      id,
      [
        ...new Set([
          ...(book.info.aliases[id] ?? []),
          ...(aliases.get(id) ?? []),
        ]),
      ].filter(Boolean),
    );
    book.info.aliases[id] = retainedAliases;
    book.info.conventions![id] = {
      countBasis: e.source?.countBasis,
      loadConvention: e.source?.loadConvention,
    };
    return {
      id,
      metadata: { workbookAliases: retainedAliases, source: e.source },
    };
  });
  for (const entry of workout) writeFixedWorkout(book, table, entry, lang);
  equipment.finish();
  provenance(book, catalog.release, records);
  return { refreshed: refreshed.length, release: catalog.release };
}
