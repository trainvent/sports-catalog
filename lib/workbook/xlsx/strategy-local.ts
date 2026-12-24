import { movementLabels } from "../../model/movement-labels.ts";
import { unit } from "../scoring/labels.ts";
import { column, type Cell } from "../scoring/types.ts";
import { elements, type Sheet, type XlsxPackage } from "./package.ts";
import { INPUT_COLOR, targetInputStyle } from "./strategy-phases.ts";

export const localId = /^local:[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
export const idColumn = 11;
export const metadata = [1, 2, 3, 4, 5, 6, 7, 8];
const exerciseUnits = new Set(["reps", "seconds", "minutes", "metres", "per-side"]);
const patterns = new Set(Object.values(movementLabels).flatMap(({ en, de }) => [en, de]));
const maxDifficulty = 10;

export function nextLocalId(name: string, used: Set<string>) {
  const slug = name.toLowerCase().replaceAll("ß", "ss").normalize("NFKD")
    .replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const base = "local:" + (!slug ? "exercise" : /^\d/.test(slug) ? "exercise_" + slug : slug);
  let id = base;
  for (let suffix = 2; used.has(id); suffix++) id = base + "_" + suffix;
  used.add(id);
  return id;
}

export function invalidMetadata(cells: Cell[], local: boolean) {
  return metadata.filter(col => {
    const value = cells[col];
    switch (col) {
      case 1: return local ? !exerciseUnits.has(unit(value)) : !value;
      case 2: return local && !patterns.has(String(value));
      case 3: return typeof value !== "number" || value < 0 || value > maxDifficulty;
      case 4: return typeof value !== "number" || value < 0;
      case 5: return typeof value !== "number" || value <= 0;
      default: return local && (typeof value !== "string" || !value.trim());
    }
  });
}

export function markLibraryInputs(book: XlsxPackage, library: Sheet, editing: boolean) {
  const formats = book.read("xl/styles.xml");
  const xfs = elements(elements(formats, "cellXfs")[0]!, "xf");
  const fills = elements(elements(formats, "fills")[0]!, "fill");
  const cells = new Map(elements(library.doc, "c").map(c => [c.getAttribute("r"), c]));
  const style = (ref: string) => Number(cells.get(ref)?.getAttribute("s") ?? 0);
  const restored = new Map<string, number>();
  const inputStyles = new Map<number, number>();
  for (const [i, row] of library.values.entries()) {
    if (i < 2 || !row[0]) continue;
    const missing = editing && localId.test(String(row[idColumn])) ? invalidMetadata(row, true) : [];
    const normal = xfs[style("A" + (i + 1))]?.getAttribute("fillId");
    for (const col of metadata) {
      const ref = column(col) + (i + 1);
      const base = style(ref);
      const xf = xfs[base]!;
      const fill = fills[Number(xf.getAttribute("fillId"))];
      const green = fill && elements(fill, "fgColor")[0]?.getAttribute("rgb") === INPUT_COLOR;
      if (missing.includes(col)) {
        if (green) continue;
        if (!inputStyles.has(base)) inputStyles.set(base, targetInputStyle(book, base, formats));
        book.set(library, i + 1, col, row[col] ?? null, undefined, inputStyles.get(base));
      } else if (green && normal) {
        const key = base + "/" + normal;
        if (!restored.has(key)) {
          const container = elements(formats, "cellXfs")[0]!;
          const original = xf.cloneNode(true) as typeof xf;
          original.setAttribute("fillId", normal);
          const index = elements(container, "xf").findIndex(x => x.toString() === original.toString());
          if (index < 0) container.appendChild(original);
          restored.set(key, index < 0 ? elements(container, "xf").length - 1 : index);
        }
        cells.get(ref)!.setAttribute("s", String(restored.get(key)));
      }
    }
  }
  if (inputStyles.size || restored.size) {
    const container = elements(formats, "cellXfs")[0]!;
    container.setAttribute("count", String(elements(container, "xf").length));
    book.write("xl/styles.xml", formats);
  }
}
