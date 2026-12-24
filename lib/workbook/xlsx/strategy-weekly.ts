import type { WeeklySuggestion } from "./weekly-suggestions.ts";
import { diarySheet, JOURNAL_COLOR } from "./diary-sheet.ts";
import { styles } from "./scoring-layout.ts";
import { elements, XLSX_LIMITS, type Sheet, type XlsxPackage } from "./package.ts";
import type { ExerciseGroup } from "./strategy-groups.ts";
import { phaseName, phaseWeeks } from "./strategy-phases.ts";

const labels = {
  de: {
    name: "Rückblick",
    legacy: "Wochenrückblick",
    weekly: "Wochenrückblick",
    recap: "Planrückblick",
    prompt: "Frage",
    response: "Antwort",
    questions: ["Zielfortschritt", "Was funktioniert hat", "Was ich ändere", "Erholung und Wohlbefinden", "Beobachtungen zu Weste und Last", "Nächster Plan"],
    columns: [
      "Wochenbeginn",
      "Programmwoche",
      "Phase",
      "Geplante Minuten",
      "Schwerpunkt",
      "Wochenziel",
      "Was besser wurde",
      "Erholung und Wohlbefinden",
      "Wiederholen oder steigern",
      "Was ich anpasse",
      "Reflektiert",
    ],
    choices: ["Ja", "Nein"],
  },
  en: {
    name: "Review",
    legacy: "Weekly",
    weekly: "Weekly review",
    recap: "Plan recap",
    prompt: "Prompt",
    response: "Response",
    questions: ["Goal progress", "What worked", "What to change", "Recovery and comfort", "Vest / load observations", "Next plan"],
    columns: [
      "Week start",
      "Program week",
      "Phase",
      "Planned minutes",
      "Focus",
      "Weekly goal",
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

export function isReview(strategy: Sheet, sheet: Sheet) {
  const text = labels[strategy.name === "Strategie" ? "de" : "en"];
  return sheet.name === text.name || sheet.name === text.legacy;
}

export function weeklyCalendar(strategy: Sheet, groups: ReadonlyMap<string, ExerciseGroup>) {
  const de = strategy.name === "Strategie";
  const text = labels[de ? "de" : "en"];
  const plan = strategy.values[2]!;
  const date = typeof plan[4] === "number" ? plan[4] : (Date.parse(String(plan[4])) - EXCEL_EPOCH) / DAY;
  const duration = Number(plan[8]);
  if (
    !Number.isInteger(date) ||
    date < 1 ||
    date + WEEK * duration - 1 > LAST_EXCEL_DATE ||
    duration + 5 + text.questions.length > XLSX_LIMITS.rows
  )
    throw new Error("Check Strategy E3 and I3.");
  const phases = phaseWeeks(duration, Math.max(...[...groups.values()].map((g) => g.exercises.length)));
  return { date, duration, phases };
}

export function writeWeekly(book: XlsxPackage, strategy: Sheet, groups: ReadonlyMap<string, ExerciseGroup>, suggestions?: WeeklySuggestion[]) {
  const de = strategy.name === "Strategie";
  const text = labels[de ? "de" : "en"];
  const plan = strategy.values[2]!;
  const { date, duration, phases } = weeklyCalendar(strategy, groups);
  const names = phases.flatMap(({ start, end }, i) =>
    Array<string>(end - start + 1).fill(phaseName(de, phases.length, i)),
  );
  const reviews = book.sheets.filter(sheet => isReview(strategy, sheet));
  if (reviews.length > 1) throw new Error("Keep only one review sheet.");
  const existing = reviews[0];
  const answers: string[] = [];
  const oldColumns = text.columns.filter((_, i) => i < 3 || i >= 6);
  const oldLayout = existing && oldColumns.every((name, i) => existing.values[1]?.[i] === name);
  const columns = oldLayout ? oldColumns : text.columns;
  let previousWeeks = 0;
  if (existing) {
    if (!columns.every((name, i) => existing.values[1]?.[i] === name))
      throw new Error("Unexpected weekly review columns.");
    const recap = existing.values.findIndex(row => row[0] === text.recap);
    const legacy = existing.name === text.legacy;
    const end = recap < 0 ? existing.values.length : recap - 1;
    if (!legacy && recap < 0) throw new Error("Missing plan recap.");
    if (recap >= 0) {
      for (const [i, prompt] of text.questions.entries()) {
        const index = recap + 2 + i;
        const row = existing.values[index];
        const answer = row?.[3];
        if (row?.[0] !== prompt || (answer != null && typeof answer !== "string") ||
            existing.formulas?.[index]?.some(Boolean) || row.some((v, col) => col !== 0 && col !== 3 && v != null && v !== ""))
          throw new Error(existing.name + "!D" + (index + 1) + ": check the plan recap.");
        answers.push(answer ?? "");
      }
      if (existing.values.slice(recap + 2 + answers.length).some(row => row.some(v => v != null && v !== "")))
        throw new Error("Unexpected data below the plan recap.");
    }
    const rows = existing.values.slice(2, end);
    previousWeeks = rows.length;
    if (!suggestions && !oldLayout && !legacy && rows.length === duration &&
        rows.every((r, i) => r[0] === date + i * WEEK && r[1] === i + 1 && r[2] === names[i]))
      return;
    for (const [i, row] of rows.entries()) {
      if (
        existing.formulas?.[i + 2]?.slice(3).some(Boolean) ||
        row.slice(columns.length).some((v) => v != null) ||
        ((i >= duration || row[0] !== date + i * WEEK) && row.slice(3).some((v) => v != null && v !== ""))
      )
        throw new Error(text.name + " " + (i + 3) + ": changing the plan would displace a weekly review.");
    }
    if (legacy) {
      const workbook = book.read("xl/workbook.xml");
      elements(workbook, "sheet").find(s => s.getAttribute("name") === text.legacy)!.setAttribute("name", text.name);
      book.write("xl/workbook.xml", workbook);
      existing.name = text.name;
    }
  }
  const base = styles(book, true);
  const colors = base.calculations!;
  const sheet = diarySheet(book, text.name, [18, 19, 17, 18, 27, 44, 36, 36, 36, 36, 16], 3, JOURNAL_COLOR);
  sheet.row(1, 23)(0, text.weekly, colors.section);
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
    const prior = i < previousWeeks ? existing?.values[i + 2] : undefined;
    const suggestion = suggestions?.[i];
    write(3, suggestion?.minutes ?? null, stripe.body, suggestion?.formula);
    const value = (col: number, fallback?: string) => {
      const saved = oldLayout ? null : prior?.[col];
      return saved != null && String(saved).trim() ? saved : fallback ?? null;
    };
    write(4, value(4, suggestion?.focus), stripe.input);
    write(5, value(5, suggestion?.goal), stripe.input);
    for (let col = 6; col < text.columns.length; col++)
      write(col, prior?.[oldLayout ? col - 3 : col] ?? null, stripe.input);
  });
  const recap = duration + 4;
  sheet.row(recap, 23)(0, text.recap, colors.section);
  sheet.merge(0, 7, recap);
  const fields = sheet.row(recap + 1, 26);
  fields(0, text.prompt, base.header);
  fields(3, text.response, base.header);
  sheet.merge(0, 2, recap + 1);
  sheet.merge(3, 7, recap + 1);
  text.questions.forEach((question, i) => {
    const n = recap + 2 + i;
    const stripe = i % 2 ? colors.odd : colors.even;
    const write = sheet.row(n, 60);
    write(0, question, stripe.body);
    write(3, answers[i] || null, stripe.input);
    sheet.merge(0, 2, n);
    sheet.merge(3, 7, n);
  });
  sheet.choices(text.columns.length - 1, duration + 2, text.choices, 3, true);
  sheet.save();
}
