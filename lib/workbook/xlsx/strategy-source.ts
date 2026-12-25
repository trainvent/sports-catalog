import { SITE_ORIGIN } from "../../config.ts";
import { colIndex } from "../scoring/types.ts";
import { add, elements, type Sheet, type XlsxPackage } from "./package.ts";

const sourceColumn = 32; // AG, one spacer after the workout stations.
const sourceName = "Trnvnt";
const sourceFormula = `=HYPERLINK("${SITE_ORIGIN}","${sourceName}")`;
const widths = [17, 30];
const labels = {
  de: ["Quellen", "ID-Präfix", "Quellenlink"],
  en: ["Sources", "ID prefix", "Source link"],
} as const;

export function addCatalogSource(book: XlsxPackage, library: Sheet, de: boolean) {
  if (library.values[2]?.[sourceColumn] === "catalog" &&
      library.formulas?.[2]?.[sourceColumn + 1] === `=HYPERLINK("${SITE_ORIGIN}","${SITE_ORIGIN}")`) {
    book.set(library, 3, sourceColumn + 1, sourceName, sourceFormula);
    return;
  }
  const merges = elements(library.doc, "mergeCells")[0];
  const cols = elements(library.doc, "cols")[0];
  if (!merges || !cols) return;
  const ranges = elements(merges, "mergeCell");
  const oldLabel = (de ? "Übungskatalog" : "Exercise catalog") + " · " + new URL(SITE_ORIGIN).hostname + " ↗";
  const oldLink = library.formulas?.[0]?.[sourceColumn] === `=HYPERLINK("${SITE_ORIGIN}","${oldLabel}")`
    ? ranges.find(node => node.getAttribute("ref") === "AG1:AK1") : undefined;
  for (const rows of [library.values, library.formulas]) {
    if (rows?.slice(0, 3).some((row, i) => row?.slice(sourceColumn + Number(i === 0 && !!oldLink), sourceColumn + widths.length)
      .some(value => value != null && value !== ""))) return;
  }
  for (const merge of ranges) {
    if (merge === oldLink) continue;
    const range = /^([A-Z]+)[123]:([A-Z]+)\d+$/.exec(merge.getAttribute("ref") ?? "");
    if (range && colIndex(range[1]!) < sourceColumn + widths.length && colIndex(range[2]!) >= sourceColumn) return;
  }

  const columns = elements(cols, "col");
  widths.forEach((width, index) => {
    const n = sourceColumn + index + 1;
    if (columns.some(c => Number(c.getAttribute("min")) <= n && Number(c.getAttribute("max")) >= n)) return;
    const next = columns.find(c => Number(c.getAttribute("min")) > n);
    const col = add(cols, "col", { min: n, max: n, width, customWidth: 1 });
    if (next) cols.insertBefore(col, next);
  });
  const cells = elements(library.doc, "c");
  const style = (row: number) => Number(cells.find(c => c.getAttribute("r") === "Z" + row)?.getAttribute("s") ?? 0);
  const [title, prefix, link] = labels[de ? "de" : "en"];
  book.set(library, 1, sourceColumn, title, undefined, style(1));
  (oldLink ?? add(merges, "mergeCell")).setAttribute("ref", "AG1:AH1");
  merges.setAttribute("count", String(elements(merges, "mergeCell").length));
  book.set(library, 2, sourceColumn, prefix, undefined, style(2));
  book.set(library, 2, sourceColumn + 1, link, undefined, style(2));
  book.set(library, 3, sourceColumn, "catalog", undefined, style(3));
  book.set(library, 3, sourceColumn + 1, sourceName, sourceFormula, style(3));
}
