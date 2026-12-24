import { diarySheet, JOURNAL_COLOR } from "./diary-sheet.ts";
import { styles } from "./scoring-layout.ts";
import { XLSX_LIMITS, type Sheet, type XlsxPackage } from "./package.ts";
import type { ExerciseGroup } from "./strategy-groups.ts";
import { phaseName, phaseWeeks } from "./strategy-phases.ts";

const labels = {
  de: {
    name: "Wochenrückblick",
    columns: [
      "Wochenbeginn",
      "Programmwoche",
      "Phase",
      "Was besser wurde",
      "Erholung und Wohlbefinden",
      "Wiederholen oder steigern",
      "Was ich anpasse",
      "Reflektiert",
    ],
    choices: ["Ja", "Nein"],
  },
  en: {
    name: "Weekly",
    columns: [
      "Week start",
      "Program week",
      "Phase",
      "What improved",
      "Recovery and comfort",
      "Repeat or progress",
      "What to adjust",
      "Reviewed",
    ],
    choices: ["Yes", "No"],
  },
};
const DAY = 86400000;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const LAST_EXCEL_DATE = 2958465;
export const WEEK = 7;

export function weekday(date: number) {
  return new Date(EXCEL_EPOCH + date * DAY).getUTCDay();
}

export function weeklyName(strategy: Sheet) {
  return labels[strategy.name === "Strategie" ? "de" : "en"].name;
}

export function writeWeekly(book: XlsxPackage, strategy: Sheet, groups: ReadonlyMap<string, ExerciseGroup>) {
  const de = strategy.name === "Strategie";
  const text = labels[de ? "de" : "en"];
  const plan = strategy.values[2]!;
  const date = typeof plan[4] === "number" ? plan[4] : (Date.parse(String(plan[4])) - EXCEL_EPOCH) / DAY;
  const duration = Number(plan[8]);
  if (
    !Number.isInteger(date) ||
    date < 1 ||
    date + WEEK * duration - 1 > LAST_EXCEL_DATE ||
    duration + 2 > XLSX_LIMITS.rows
  )
    throw new Error("Check Strategy E3 and I3.");
  const phases = phaseWeeks(duration, Math.max(...[...groups.values()].map((g) => g.exercises.length)));
  const calendar = { date, duration, phases };
  const names = phases.flatMap(({ start, end }, i) =>
    Array<string>(end - start + 1).fill(phaseName(de, phases.length, i)),
  );
  const existing = book.sheets.find((sheet) => sheet.name === text.name);
  if (existing) {
    if (!text.columns.every((name, i) => existing.values[1]?.[i] === name))
      throw new Error("Unexpected weekly review columns.");
    const rows = existing.values.slice(2);
    if (
      rows.length === duration &&
      rows.every((r, i) => r[0] === date + i * WEEK && r[1] === i + 1 && r[2] === names[i])
    )
      return calendar;
    for (const [i, row] of rows.entries()) {
      if (
        existing.formulas?.[i + 2]?.slice(3).some(Boolean) ||
        row.slice(8).some((v) => v != null) ||
        ((i >= duration || row[0] !== date + i * WEEK) && row.slice(3).some((v) => v != null && v !== ""))
      )
        throw new Error(text.name + " " + (i + 3) + ": changing the plan would displace a weekly review.");
    }
  }
  const base = styles(book, true);
  const colors = base.calculations!;
  const sheet = diarySheet(book, text.name, [18, 19, 17, 36, 36, 36, 36, 16], 3, JOURNAL_COLOR);
  sheet.row(1, 23)(0, text.name, colors.section);
  sheet.merge(0, text.columns.length - 1);
  const header = sheet.row(2, 34);
  text.columns.forEach((value, i) => header(i, value, base.header));
  const start = "'" + strategy.name + "'!$E$3";
  const dateRef = typeof plan[4] === "number" ? start : "DATEVALUE(" + start + ")";
  names.forEach((name, i) => {
    const stripe = i % 2 ? colors.odd : colors.even;
    const write = sheet.row(i + 3, 72);
    write(0, date + i * WEEK, stripe.date, dateRef + "+" + i * WEEK);
    write(1, i + 1, stripe.body);
    write(2, name, stripe.body);
    for (let col = 3; col < text.columns.length; col++)
      write(col, existing?.values[i + 2]?.[col] ?? null, stripe.input);
  });
  sheet.choices(7, duration + 2, text.choices, 3, true);
  sheet.save();
  return calendar;
}
