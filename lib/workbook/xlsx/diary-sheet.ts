import { add, elements, NS, xml, type XlsxPackage } from "./package.ts";
import { column, type Cell } from "../scoring/types.ts";
import { MIME } from "./scoring-layout.ts";

export const JOURNAL_COLOR = "FF16A085";

function registerSheet(book: XlsxPackage, name: string) {
  const workbook = book.read("xl/workbook.xml");
  const rels = book.read("xl/_rels/workbook.xml.rels");
  const types = book.read("[Content_Types].xml");
  const sheetId = Math.max(...elements(workbook, "sheet").map((s) => Number(s.getAttribute("sheetId")))) + 1;
  const path = "xl/worksheets/strategy-" + sheetId + ".xml",
    id = "strategySheet" + sheetId;
  const sheet = add(elements(workbook, "sheets")[0]!, "sheet", { name, sheetId });
  sheet.setAttributeNS(NS.office, "r:id", id);
  add(
    rels.documentElement!,
    "Relationship",
    { Id: id, Type: NS.office + "/worksheet", Target: path.slice(3) },
    NS.rel,
  );
  add(types.documentElement!, "Override", { PartName: "/" + path, ContentType: MIME.sheet }, NS.content);
  const calc = elements(workbook, "calcPr")[0] ?? add(workbook.documentElement!, "calcPr");
  calc.setAttribute("calcMode", "auto");
  calc.setAttribute("fullCalcOnLoad", "1");
  book.write("xl/workbook.xml", workbook);
  book.write("xl/_rels/workbook.xml.rels", rels);
  book.write("[Content_Types].xml", types);
  return path;
}

export function diarySheet(book: XlsxPackage, name: string, widths: number[], frozen: number, color: string) {
  const existing = book.sheets.find(sheet => sheet.name === name);
  const path = existing?.path ?? registerSheet(book, name);
  const doc = xml(`<worksheet xmlns="${NS.sheet}"/>`);
  const root = doc.documentElement!;
  add(add(root, "sheetPr"), "tabColor", { rgb: color });
  const view = add(add(root, "sheetViews"), "sheetView", {
    workbookViewId: 0,
    showGridLines: 0,
    zoomScale: 85,
  });
  add(view, "pane", {
    xSplit: frozen,
    ySplit: 2,
    topLeftCell: column(frozen) + "3",
    activePane: "bottomRight",
    state: "frozen",
  });
  const cols = add(root, "cols");
  widths.forEach((width, i) => add(cols, "col", { min: i + 1, max: i + 1, width, customWidth: 1 }));
  const data = add(root, "sheetData"),
    merges = add(root, "mergeCells");
  let count = 0;
  function merge(first: number, last: number, index = 1) {
    if (last <= first) return;
    add(merges, "mergeCell", { ref: column(first) + index + ":" + column(last) + index });
    merges.setAttribute("count", String(++count));
  }
  function row(index: number, height: number) {
    const r = add(data, "row", { r: index, ht: height, customHeight: 1 });
    return (col: number, value: Cell, style: number, formula?: string) => {
      const c = add(r, "c", { r: column(col) + index, s: style });
      if (formula) add(c, "f").textContent = formula;
      if (value === null) return;
      if (typeof value === "string") {
        c.setAttribute("t", formula ? "str" : "inlineStr");
        add(formula ? c : add(c, "is"), formula ? "v" : "t").textContent = value;
      } else add(c, "v").textContent = String(value);
    };
  }
  let validations: ReturnType<typeof add> | undefined;
  let validationCount = 0;
  function choices(col: number, last: number, values: readonly string[] | string, first = 3, strict = false) {
    if (last < first) return;
    const letter = column(col);
    validations ??= add(root, "dataValidations");
    validations.setAttribute("count", String(++validationCount));
    const list = add(validations, "dataValidation", {
      type: "list", allowBlank: 1, showErrorMessage: Number(strict), errorStyle: "stop",
      sqref: first === last ? letter + first : letter + first + ":" + letter + last,
    });
    add(list, "formula1").textContent = typeof values === "string" ? values : '"' + values.join(",") + '"';
  }
  function hideAfterLastColumn(size: number) {
    if (size) add(cols, "col", { min: widths.length + 1, max: widths.length + size, hidden: 1 });
  }
  function save() {
    if (existing) existing.doc = doc;
    else book.write(path, doc);
  }
  return { row, merge, choices, hideAfterLastColumn, save };
}
