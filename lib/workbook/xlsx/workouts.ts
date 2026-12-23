import type { WorkbookCatalog } from "../../audit/workbook-coverage.ts";
import type { PreparedExercise } from "../prepare.ts";
import { prepareWorkbook } from "../prepare.ts";
import { canonical, label } from "../scoring/labels.ts";
import { column, type Cell } from "../scoring/types.ts";
import { XlsxPackage, type Table } from "./package.ts";
import { range, resize, available, createTable } from "./library-tables.ts";
import { writeOwnedWorkout } from './workout-stations.ts';
export interface FixedWorkout {
  id: string;
  name: string;
  compositeId?: string;
  stations: { exercise: PreparedExercise; work: number; rest: number }[];
}
export function planFixedWorkout(
  book: XlsxPackage,
  catalog: WorkbookCatalog,
  input: unknown,
  lang: "en" | "de",
  get: (v: string, s: string) => PreparedExercise,
): FixedWorkout[] {
  const table = book.tables.find((t) => t.name === "FixedWorkouts");
  const existing: FixedWorkout[] = [];
  if (table) {
    const r = range(table),
      cols = Object.fromEntries(
        table.headers.map((h, i) => [canonical(h), r.col + i]),
      );
    for (let row = r.first + 1; row <= r.last; row++) {
      const id = String(
        table.sheet.values[row - 1]?.[cols["Workout ID"]!] ?? "",
      );
      if (!id) continue;
      const composite = catalog.composites?.find(
        (c) =>
          c.id === (book.info.workouts?.[id]?.compositeId ?? id) ||
          c.sources.some((s) => s.sourceId === id),
      );
      if (composite)
        existing.push({
          id,
          name: composite.name[lang] ?? composite.name.en,
          compositeId: composite.id,
          stations: composite.stations.map((s) => ({
            exercise: get(s.variantId, s.setupId),
            work: s.workSeconds ?? 0,
            rest: s.restSeconds ?? 0,
          })),
        });
    }
  }
  if (input !== undefined) {
    const result = prepareWorkbook(catalog, input);
    if (!result.ok)
      throw new Error(result.issues.map((i) => i.message).join(" "));
    for (const request of result.request!.workouts) {
      const old = existing.find(
        (w) =>
          w.id === request.key ||
          ("compositeId" in request && w.compositeId === request.compositeId),
      );
      if (old) continue;
      const composite =
        "compositeId" in request
          ? catalog.composites!.find((c) => c.id === request.compositeId)!
          : undefined;
      const stations = result.stations
        .filter((s) => s.workoutKey === request.key)
        .map((s) => {
          const p = s.prescription;
          if (
            p.repetitions !== undefined ||
            (p.sets !== undefined && p.sets !== 1) ||
            (p.loadKg !== undefined && p.loadKg !== 0) ||
            p.loadMode ||
            p.notes
          )
            throw new Error(
              "Fixed-workout scoring supports timed stations without prescribed loads or extra set prescriptions.",
            );
          const exercise = result.exercises.find(
            (e) => e.key === s.exerciseKey,
          )!;
          if (!exercise.variantId || !exercise.setupId)
            throw new Error(
              "Fixed workout stations need an exact catalogue variant and setup.",
            );
          return {
            exercise: get(exercise.variantId, exercise.setupId),
            work: p.workSeconds ?? 0,
            rest: p.restSeconds ?? 0,
          };
        });
      existing.push({
        id: request.key,
        name: composite
          ? (composite.name[lang] ?? composite.name.en)
          : "name" in request
            ? request.name
            : request.key,
        ...(composite ? { compositeId: composite.id } : {}),
        stations,
      });
    }
  }
  if(existing.length>1&&!book.tables.find(t=>t.name==='FixedWorkoutStations')?.headers.map(canonical).includes('Workout ID'))throw new Error('This template supports one fixed workout. Use a request containing one workout.');
  if(existing.length===1&&table&&!book.tables.find(t=>t.name==='FixedWorkoutStations')?.headers.map(canonical).includes('Workout ID')){
    const r=range(table),idColumn=r.col+table.headers.map(canonical).indexOf('Workout ID');
    for(let row=r.first+1;row<=r.last;row++){const id=table.sheet.values[row-1]?.[idColumn];if(id&&id!==existing[0]!.id)throw new Error('A different fixed workout already occupies this template.');}
  }
  for (const workout of existing) {
    if (!workout.stations.length || workout.stations.some(s => !Number.isFinite(s.work) || s.work <= 0 || !Number.isFinite(s.rest) || s.rest < 0 || typeof s.exercise.source?.planning.defaultDifficulty !== "number")) throw new Error("Fixed workouts need timed stations with complete scoring data.");
  }
  return existing;
}
export function writeFixedWorkout(
  book: XlsxPackage,
  library: Table,
  workout: FixedWorkout,
  lang: "en" | "de",
) {
  const owned=book.tables.find(t=>t.name==='FixedWorkoutStations'&&t.headers.map(canonical).includes('Workout ID'));
  if(owned)return writeOwnedWorkout(book,library,workout,lang,owned);
  const workoutHeaders = [
    "Workout ID",
    "Workout name",
    "Unit",
    "Base intensity",
    "Weight factor (% per kg)",
    "Set multiplier",
    "Station count",
    "Data status",
  ];
  const table =
    book.tables.find((t) => t.name === "FixedWorkouts") ??
    createTable(
      book,
      library.sheet,
      "FixedWorkouts",
      11,
      2,
      workoutHeaders.map((h) => label(h, lang)),
    );
  const r = range(table),
    cols = Object.fromEntries(
      table.headers.map((h, i) => [canonical(h), r.col + i]),
    );
  const stationHeaders = [
    "Exercise",
    "Work seconds",
    "Rest seconds",
    "Base intensity",
    "Work share",
    "Contribution",
    "Exercise ID",
    "Library row",
    "Data status",
  ];
  const stations =
    book.tables.find((t) => t.name === "FixedWorkoutStations") ??
    createTable(
      book,
      library.sheet,
      "FixedWorkoutStations",
      11,
      7,
      stationHeaders.map((h) => label(h, lang)),
    );
  const sr = range(stations);
  if (sr.end - sr.col + 1 !== 9)
    throw new Error("Unsupported fixed-workout station layout.");
  const required = sr.first + workout.stations.length;
  for (let row = sr.last + 1; row <= required; row++)
    if (!available(book, stations, row))
      throw new Error("Make room below the fixed-workout station table.");
  resize(book, stations, Math.max(required, sr.last));
  const total = workout.stations.reduce((sum, s) => sum + s.work, 0),
    base = workout.stations.reduce(
      (sum, s) =>
        sum +
        (Number(s.exercise.source!.planning.defaultDifficulty) * s.work) /
          total,
      0,
    );
  const lr = range(library),
    headers = library.headers.map(canonical),
    idColumn = headers.indexOf("Exercise ID"),
    ids = `ExerciseArsenal[${library.headers[idColumn]}]`,
    difficulty = `ExerciseArsenal[${library.headers[headers.indexOf("Default difficulty (0–10)")]}]`,
    end = sr.first + workout.stations.length;
  for (
    let i = 0;
    i < Math.max(workout.stations.length, sr.last - sr.first);
    i++
  ) {
    const s = workout.stations[i],
      row = sr.first + 1 + i,
      cell = (col: number) => column(sr.col + col) + row;
    const index = s
      ? library.sheet.values.findIndex(
          (v) => v?.[lr.col + idColumn] === s.exercise.key,
        ) +
        1 -
        lr.first
      : 0;
    const values: Cell[] = s
      ? [
          s.exercise.name,
          s.work,
          s.rest,
          s.exercise.source!.planning.defaultDifficulty!,
          s.work / total,
          (Number(s.exercise.source!.planning.defaultDifficulty) * s.work) /
            total,
          s.exercise.key,
          index,
          "OK",
        ]
      : Array(9).fill(null);
    const formulas: Record<number, string> = s
      ? {
          3: `=IFERROR(VALUE(INDEX(${difficulty},${cell(7)})),"")`,
          4: `=${cell(1)}/SUM(${column(sr.col + 1)}${sr.first + 1}:${column(sr.col + 1)}${end})`,
          5: `=IF(ISNUMBER(${cell(3)}),${cell(3)}*${cell(4)},"")`,
          7: `=MATCH(${cell(6)},${ids},0)`,
          8: `=IF(ISNUMBER(${cell(3)}),"OK","Missing scoring data")`,
        }
      : {};
    values.forEach((v, c) =>
      book.set(stations.sheet, row, sr.col + c, v, formulas[c]),
    );
  }
  const put = (h: string, v: Cell, f?: string) => {
    if (cols[h] === undefined) throw new Error(`FixedWorkouts needs ${h}.`);
    book.set(table.sheet, r.first + 1, cols[h]!, v, f);
  };
  put("Workout ID", workout.id);
  put("Workout name", workout.name);
  put("Unit", lang === "de" ? "Runden" : "rounds");
  put(
    "Base intensity",
    base,
    `=IF(COUNT(${column(sr.col + 3)}${sr.first + 1}:${column(sr.col + 3)}${end})=${workout.stations.length},SUM(${column(sr.col + 5)}${sr.first + 1}:${column(sr.col + 5)}${end}),"")`,
  );
  put("Weight factor (% per kg)", 0);
  put("Set multiplier", workout.stations.length);
  put("Data status", "OK");
  if (cols["Station count"] !== undefined)
    put("Station count", workout.stations.length);
  book.info.aliases[workout.id] = [
    ...(book.info.aliases[workout.id] ?? []),
    workout.name,
  ];
  if (workout.compositeId) {
    book.info.workouts ??= {};
    book.info.workouts[workout.id] = { compositeId: workout.compositeId };
  }
}
