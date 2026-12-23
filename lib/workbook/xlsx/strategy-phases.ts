import { normalize, type Cell } from "../scoring/types.ts";
import { add, elements, XLSX_LIMITS, type Sheet, type XlsxPackage } from "./package.ts";

const labels = {
  de: {
    duration: "Dauer (Wochen)", title: "Trainingsvorgaben", weeks: "Woche", rounds: "Runden",
    phases: ["Basis", "Aufbau", "Zielphase"],
    columns: ["Baustein", "Übungsgruppe", "Übung", "Sätze / Runden", "Start je Satz", "Ziel je Satz", "Einheit"],
  },
  en: {
    duration: "Duration (weeks)", title: "Training targets", weeks: "Week", rounds: "Rounds",
    phases: ["Base", "Build", "Target"],
    columns: ["Block", "Exercise group", "Exercise", "Sets / rounds", "Start per set", "Goal per set", "Unit"],
  },
};

export function targetsIndex(sheet: Sheet) {
  const title = labels[sheet.name === "Strategie" ? "de" : "en"].title;
  return sheet.values.findIndex((row, i) => i >= 14 && row[0] === title && !row[1]);
}

export function phaseWeeks(weeks: number, count: number) {
  if (!Number.isSafeInteger(weeks) || weeks < count || weeks > XLSX_LIMITS.rows)
    throw new Error("I3: enter a whole number of weeks with at least one week per phase (" + count + ").");
  let next = 1;
  return Array.from({ length: count }, (_, i) => {
    const start = next;
    next += Math.floor(weeks / count) + Number(i < weeks % count);
    return { start, end: next - 1 };
  });
}

export function writeTargets(book: XlsxPackage, sheet: Sheet, library: Sheet, parts: Map<number, string[]>) {
  const text = labels[sheet.name === "Strategie" ? "de" : "en"];
  if (!sheet.values[1]?.[8] && !sheet.values[2]?.[8] && targetsIndex(sheet) < 0) return;
  if (sheet.values[1]?.[8] !== text.duration || typeof sheet.values[2]?.[8] === "boolean")
    throw new Error("Check " + sheet.name + "!I2:I3 (" + text.duration + ").");
  const groups = new Map<string, number[]>();
  const circuits = new Map<string, number>();
  for (const [i, cells] of library.values.entries()) {
    if (i < 2) continue;
    if (cells[19]) circuits.set(normalize(String(cells[19])), i + 1);
    if (!cells[9]) continue;
    const key = normalize(String(cells[9]));
    const rows = groups.get(key) ?? [];
    rows[Number(cells[10]) - 1] = i + 1;
    groups.set(key, rows);
  }
  const count = Math.max(...Array.from(groups.values(), rows => rows.length));
  const weeks = phaseWeeks(Number(sheet.values[2]?.[8]), count);
  const old = targetsIndex(sheet);
  const first = old >= 0 ? old + 1 : Math.max(19, ...parts.keys()) + 2;
  const size = [...parts.values()].reduce((n, names) => n + Math.max(1, names.length), 0);
  const last = first + count * (size + 3) - 1;
  if (last > XLSX_LIMITS.rows) throw new Error("Too many training targets for this workbook.");
  const merges = elements(sheet.doc, "mergeCells")[0]!;
  const styles = new Map(elements(sheet.doc, "c").map(c => [c.getAttribute("r"), Number(c.getAttribute("s"))]));
  const style = (ref: string) => styles.get(ref) ?? 0;
  const conflict = () => { throw new Error("Check existing training targets before rebuilding the plan."); };
  if (old < 0 && sheet.values.slice(first - 1, last).some(row => row.some(v => v != null && v !== ""))) conflict();
  if (old >= 0 && sheet.values.slice(first).filter(cells =>
    text.columns.every((name, col) => cells[col] === name)).length !== count) conflict();
  let row = first;
  function set(col: number, value: Cell, format: string, formula?: string, phaseTitle = false) {
    if (old >= 0) {
      const current = sheet.formulas?.[row - 1]?.[col];
      const previous = sheet.values[row - 1]?.[col];
      if (formula) {
        if (current?.replaceAll("'", "") !== formula.replaceAll("'", "")) conflict();
      } else if (current || (phaseTitle ? !String(previous).includes(" · " + text.weeks + " ") : previous !== value)) {
        conflict();
      }
    }
    book.set(sheet, row, col, value, formula, style(format));
  }
  function finish(height: number) {
    const node = elements(sheet.doc, "row").find(r => r.getAttribute("r") === String(row))!;
    node.setAttribute("ht", String(height));
    node.setAttribute("customHeight", "1");
    row++;
  }
  function heading(title: string, format: string) {
    set(0, title, format, undefined, row !== first);
    if (old < 0) add(merges, "mergeCell", { ref: "A" + row + ":G" + row });
    finish(23);
  }
  heading(text.title, "A1");
  for (const [i, {start, end}] of weeks.entries()) {
    const phase = count === 3 ? text.phases[i] : "Phase " + (i + 1);
    heading(phase + " · " + text.weeks + " " + start + (start === end ? "" : "–" + end), "A2");
    text.columns.forEach((value, col) => set(col, value, "A2"));
    finish(30);
    let stripe = false;
    for (const [part, names] of parts) {
      const id = sheet.values[part - 1]![0]!;
      const fill = stripe ? "A16" : "A15";
      stripe = !stripe;
      const link = (col: number, source: number, field: number, letter: string) =>
        set(col, library.values[source - 1]![field]!, fill, "='" + library.name + "'!$" + letter + "$" + source);
      if (!names.length) {
        const source = circuits.get(normalize(String(id)))!;
        set(0, id, fill, "=$A$" + part);
        link(2, source, 20, "U");
        link(3, source, 21, "V");
        set(6, text.rounds, fill);
        finish(30);
      }
      for (const key of names) {
        const stages = groups.get(key)!;
        const source = stages[Math.min(i, stages.length - 1)]!;
        set(0, id, fill, "=$A$" + part);
        link(1, stages[0]!, 9, "J");
        link(2, source, 0, "A");
        if (old < 0) for (const col of [3, 4, 5]) book.set(sheet, row, col, null, undefined, style("I3"));
        link(6, source, 1, "B");
        finish(32);
      }
    }
    row++;
  }
  merges.setAttribute("count", String(elements(merges, "mergeCell").length));
}
