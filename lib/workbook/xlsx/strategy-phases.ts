import { HEADING_COLORS } from "./scoring-layout.ts";
import { normalize, type Cell } from "../scoring/types.ts";
import { add, elements, XLSX_LIMITS, type Sheet, type XlsxPackage } from "./package.ts";

const labels = {
  de: {
    weight: "Zusatzgewicht",
    switchUnit: "Vor dem Einheitenwechsel Zusatzgewichte löschen oder die bisherige Einheit wählen.",
    duration: "Dauer (Wochen)", title: "Trainingsvorgaben", weeks: "Woche", legacySets: "Sätze / Runden", rounds: "Runden",
    phases: ["Basis", "Aufbau", "Zielnah"],
    columns: ["Baustein", "Übungsgruppe", "Übung", "Sätze", "Start je Satz", "Ziel je Satz", "Einheit"],
  },
  en: {
    weight: "Added weight",
    switchUnit: "Clear added weights before switching units or restore the original unit.",
    duration: "Duration (weeks)", title: "Training targets", weeks: "Week", legacySets: "Sets / rounds", rounds: "Rounds",
    phases: ["Base", "Build", "Target"],
    columns: ["Block", "Exercise group", "Exercise", "Sets", "Start per set", "Goal per set", "Unit"],
  },
};

export function targetsIndex(sheet: Sheet) {
  const title = labels[sheet.name === "Strategie" ? "de" : "en"].title;
  return sheet.values.findIndex((row, i) => i >= 14 && row[0] === title && !row[1]);
}

export function phaseName(de: boolean, count: number, index: number) {
  return count === 3 ? labels[de ? "de" : "en"].phases[index]! : "Phase " + (index + 1);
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

export const INPUT_COLOR = "FFD8EDDF";

export function targetInputStyle(book: XlsxPackage, base: number, shared?: ReturnType<XlsxPackage["read"]>) {
  return filledStyle(book, base, INPUT_COLOR, shared);
}

function filledStyle(book: XlsxPackage, base: number, color: string, shared?: ReturnType<XlsxPackage["read"]>) {
  const path = "xl/styles.xml";
  const doc = shared ?? book.read(path);
  const fills = elements(doc, "fills")[0]!;
  const formats = elements(doc, "cellXfs")[0]!;
  const fillId = elements(fills, "fill").length;
  const pattern = add(add(fills, "fill"), "patternFill", { patternType: "solid" });
  add(pattern, "fgColor", { rgb: color });
  fills.setAttribute("count", String(fillId + 1));
  const index = elements(formats, "xf").length;
  formats.appendChild(elements(formats, "xf")[base]!.cloneNode(true));
  const input = elements(formats, "xf")[index]!;
  input.setAttribute("fillId", String(fillId));
  input.setAttribute("applyFill", "1");
  formats.setAttribute("count", String(index + 1));
  if (!shared) book.write(path, doc);
  return index;
}

export function writeTargets(book: XlsxPackage, sheet: Sheet, library: Sheet, parts: Map<number, string[]>) {
  const text = labels[sheet.name === "Strategie" ? "de" : "en"];
  if (!sheet.values[1]?.[8] && !sheet.values[2]?.[8] && targetsIndex(sheet) < 0) return;
  if (sheet.values[1]?.[8] !== text.duration || typeof sheet.values[2]?.[8] === "boolean")
    throw new Error("Check " + sheet.name + "!I2:I3 (" + text.duration + ").");
  const groups = new Map<string, number[]>();

  for (const [i, cells] of library.values.entries()) {
    if (i < 2) continue;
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
  const size = [...parts.values()].reduce((n, names) => n + names.length, 0);
  if (!size && old < 0) return;
  const last = first + count * (size + 3) - 1;
  if (last > XLSX_LIMITS.rows) throw new Error("Too many training targets for this workbook.");
  const merges = elements(sheet.doc, "mergeCells")[0]!;
  const styles = new Map(elements(sheet.doc, "c").map(c => [c.getAttribute("r"), Number(c.getAttribute("s"))]));
  const style = (ref: string) => styles.get(ref) ?? 0;
  const conflict = () => { throw new Error("Check existing training targets before rebuilding the plan."); };
  if (old < 0 && sheet.values.slice(first - 1, last).some(row => row.some(v => v != null && v !== ""))) conflict();
  const headers: number[] = [];
  if (old >= 0) {
    for (let i = first; i < sheet.values.length; i++) {
      const cells = sheet.values[i]!;
      if (!text.columns.every((name, col) => cells[col] === name || (col === 3 && cells[col] === text.legacySets))) continue;
      headers.push(i + 1);
      if (cells[3] === text.legacySets) book.set(sheet, i + 1, 3, text.columns[3]!);
    }
    if (headers.length !== count) conflict();
    // Keep user inputs and references at their original addresses on legacy refreshes.
    for (let i = headers[0]!; i < sheet.values.length; i++) {
      const cells = sheet.values[i]!;
      const formulas = sheet.formulas?.[i] ?? [];
      const part = Number(/^=\$A\$(\d+)$/.exec(formulas[0] ?? "")?.[1]);
      if (parts.get(part)?.length !== 0) continue;
      const source = library.values.findIndex((r, index) => index >= 2 &&
        normalize(String(r[19])) === normalize(String(sheet.values[part - 1]![0]))) + 1;
      const ref = (col: number, letter: string) =>
        formulas[col]?.replaceAll("'", "") === "=" + library.name + "!$" + letter + "$" + source;
      if (!source || !ref(2, "U") || !ref(3, "V") || cells[6] !== text.rounds || formulas[6] ||
          [1, 4, 5].some(col => formulas[col] || cells[col] != null)) conflict();
      for (const col of [0, 2, 3, 6]) book.set(sheet, i + 1, col, null, undefined, 0);
    }
  }
  const inputStyle = old < 0 ? targetInputStyle(book, style("H3")) : undefined;
  const headingStyles = book.read("xl/styles.xml");
  const headingStyle = (base: string, color: string, ref: string) => {
    const format = elements(elements(headingStyles, "cellXfs")[0]!, "xf")[style(ref)];
    const fill = elements(elements(headingStyles, "fills")[0]!, "fill")[Number(format?.getAttribute("fillId"))];
    if (fill && elements(fill, "fgColor")[0]?.getAttribute("rgb") === color) return style(ref);
    return filledStyle(book, style(base), color, headingStyles);
  };
  styles.set("title", headingStyle("A1", HEADING_COLORS.title, "A" + first));
  styles.set("phase", headingStyle("A1", HEADING_COLORS.section, "A" + (first + 1)));
  styles.set("columns", headingStyle("A2", HEADING_COLORS.header, "A" + (first + 2)));
  book.write("xl/styles.xml", headingStyles);
  const unit = sheet.values[2]?.[9] ?? (String(library.values[1]?.[14]).endsWith(" lb") ? "lb" : "kg");
  const weightHeader = text.weight + " (" + unit + ")";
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
    if (old < 0) add(merges, "mergeCell", { ref: "A" + row + ":H" + row });
    finish(23);
  }
  heading(text.title, "title");
  for (const [i, {start, end}] of weeks.entries()) {
    if (old >= 0) row = headers[i]! - 1;
    const phase = phaseName(sheet.name === "Strategie", count, i);
    heading(phase + " · " + text.weeks + " " + start + (start === end ? "" : "–" + end), "phase");
    text.columns.forEach((value, col) => set(col, value, "columns"));
    const previousHeader = sheet.values[row - 1]?.[7];
    if (old < 0 || previousHeader != null) {
      if (sheet.formulas?.[row - 1]?.[7]) conflict();
      if (old >= 0 && previousHeader !== weightHeader) {
        if (!["kg", "lb"].some(u => previousHeader === text.weight + " (" + u + ")")) conflict();
        const endRow = headers[i + 1] ? headers[i + 1]! - 2 : sheet.values.length;
        if (sheet.values.slice(row, endRow).some(cells => cells[7] != null && cells[7] !== 0))
          throw new Error(sheet.name + "!J3: " + text.switchUnit);
      }
      book.set(sheet, row, 7, weightHeader, undefined, style("columns"));
    }
    finish(30);
    let stripe = false;
    for (const [part, names] of parts) {
      if (!names.length) continue;
      const id = sheet.values[part - 1]![0]!;
      const fill = stripe ? "A16" : "A15";
      stripe = !stripe;
      const link = (col: number, source: number, field: number, letter: string) =>
        set(col, library.values[source - 1]![field]!, fill, "='" + library.name + "'!$" + letter + "$" + source);
      for (const key of names) {
        while (old >= 0 && row <= sheet.values.length && !sheet.values[row - 1]?.some(v => v != null)
          && !sheet.formulas?.[row - 1]?.some(Boolean)) row++;
        const stages = groups.get(key)!;
        const source = stages[Math.min(i, stages.length - 1)]!;
        set(0, id, fill, "=$A$" + part);
        link(1, stages[0]!, 9, "J");
        link(2, source, 0, "A");
        if (old < 0) for (const col of [3, 4, 5, 7]) book.set(sheet, row, col, null, undefined, inputStyle);
        const unit = library.values[source - 1]![1];
        const ref = "'" + library.name + "'!$B$" + source;
        const optional = '=IF(' + ref + '="","",' + ref + ')';
        if (!unit || sheet.formulas?.[row - 1]?.[6]?.replaceAll("'", "") === optional.replaceAll("'", ""))
          set(6, unit || "", fill, optional);
        else link(6, source, 1, "B");
        finish(32);
      }
    }
    row++;
  }
  // Clear the duration and unit highlights in earlier starters.
  for (const ref of ["I3", "J3"]) {
    const cell = elements(sheet.doc, "c").find(c => c.getAttribute("r") === ref);
    cell?.setAttribute("s", String(style("H3")));
  }
  merges.setAttribute("count", String(elements(merges, "mergeCell").length));
}
