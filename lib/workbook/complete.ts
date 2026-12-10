import type { WorkbookCatalog } from "../audit/workbook-coverage.ts";
import type { SportsMapping } from "../model/types.ts";
import { canonical } from "./scoring/labels.ts";
import { parsePrescription } from "./scoring/prescription.ts";
import { dailyHeaderIndex } from "./scoring/daily-layout.ts";
import {
  colIndex,
  normalize,
  type Bindings,
  type ScoringIssue,
} from "./scoring/types.ts";
import { XlsxPackage } from "./xlsx/package.ts";
import {
  completeLibrary,
  ReviewRequired,
  type Choice,
} from "./xlsx/library.ts";
import { writeScoring } from "./xlsx/scoring.ts";
export interface CompletionInput {
  bytes: Uint8Array;
  catalog: WorkbookCatalog;
  mapping?: SportsMapping;
  request?: unknown;
  choices?: Record<string, string>;
  bindings?: Bindings;
}
export type CompletionResult =
  | {
      ok: true;
      bytes: Uint8Array;
      library: { refreshed: number; release: string };
      scoring: ReturnType<typeof writeScoring>;
    }
  | { ok: false; message: string; choices: Choice[]; issues: ScoringIssue[] };
export function completeWorkbook(input: CompletionInput): CompletionResult {
  try {
    const book = new XlsxPackage(input.bytes),
      library = completeLibrary(
        book,
        input.catalog,
        input.mapping,
        input.request,
        input.choices,
      );
    const bindings: Bindings = {
      ...(input.bindings ?? { version: 1 }),
      rows: [...(input.bindings?.rows ?? [])],
    };
    for (const [key, id] of Object.entries(input.choices ?? {}))
      if (key.startsWith("daily:")) {
        const [, row, group] = key.split(":");
        bindings.rows!.push({
          dailyRow: Number(row),
          group: group!,
          exerciseId: id,
        });
      }
    try {
      const scoring = writeScoring(book, bindings);
      return { ok: true, bytes: book.save(), library, scoring };
    } catch (error) {
      const issue = (error as { issues?: ScoringIssue[] }).issues?.[0];
      if (
        !issue ||
        !["unknown_exercise", "ambiguous_exercise"].includes(issue.code)
      )
        throw error;
      const match = /^(.+)!(\d+)\/(.+)$/.exec(issue.location);
      if (!match) throw error;
      const daily = book.sheets.find((s) => s.name === match[1])!,
        row = Number(match[2]),
        group = match[3]!;
      const planCol = daily.values[dailyHeaderIndex(daily)]!.findIndex(
          (v) => canonical(v) === "Plan",
        ),
        prescription = parsePrescription(
          String(daily.values[row - 1]![planCol]),
          issue.location,
        ).find((p) => p.group === group)!;
      const candidates = book.tables
        .filter((t) => ["ExerciseArsenal", "FixedWorkouts"].includes(t.name))
        .flatMap((t) => {
          const m = /^([A-Z]+)(\d+):[A-Z]+(\d+)$/.exec(t.ref)!,
            start = colIndex(m[1]!),
            headers = t.headers.map(canonical),
            workout = t.name === "FixedWorkouts",
            id =
              start + headers.indexOf(workout ? "Workout ID" : "Exercise ID"),
            name =
              start + headers.indexOf(workout ? "Workout name" : "Exercise");
          return Array.from({ length: Number(m[3]) - Number(m[2]) }, (_, i) => {
            const values = t.sheet.values[Number(m[2]) + i] ?? [];
            return {
              id: String(values[id] ?? ""),
              name: String(values[name] ?? ""),
            };
          }).filter((c) => c.id);
        });
      const exact = candidates.filter((c) =>
        [c.name, ...(book.info.aliases[c.id] ?? [])].some(
          (n) => normalize(n) === normalize(prescription.label),
        ),
      );
      return {
        ok: false,
        message: "Choose which Library entry this Daily item uses.",
        issues: [],
        choices: [
          {
            key: `daily:${row}:${group}`,
            label: `${daily.name}, row ${row} · ${prescription.label}`,
            candidates: (exact.length ? exact : candidates).map((c) => ({
              ...c,
              name: `${c.name} · ${c.id}`,
            })),
          },
        ],
      };
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "The workbook could not be completed.",
      choices: error instanceof ReviewRequired ? error.choices : [],
      issues: (error as { issues?: ScoringIssue[] }).issues ?? [],
    };
  }
}
