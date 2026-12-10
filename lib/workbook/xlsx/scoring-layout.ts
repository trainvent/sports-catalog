import { XlsxPackage, NS, elements, xml, add } from "./package.ts";
export const SCORING_TAB_COLOR = "FF64748B";
export const HEADERS = [
  "Date",
  "Session",
  "Exercise ID",
  "Unit",
  "Sets",
  "Amount per set",
  "Target",
  "Result",
  "Exercise performance (%)",
  "Base intensity",
  "Planned kg",
  "Weight factor (% per kg)",
  "Loaded intensity",
  "Set weight",
  "Contribution",
  "Library row",
  "Data status",
];
export const SUMMARY = [
  "Date",
  "Session",
  "Planned intensity",
  "Performance",
  "Scored metrics",
  "Planned metrics",
];
export const WIDTHS = [
  15, 34, 46, 12, 10, 16, 12, 12, 18, 14, 14, 18, 18, 14, 16, 10, 24, 3, 15, 34,
  18, 14, 16, 16,
];
export const MIME = {
  sheet:
    "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
  table:
    "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml",
};
export function styles(book: XlsxPackage) {
  const path = book
    .relationships("xl/workbook.xml")
    .find((r) => r.type.endsWith("/styles"));
  if (!path) throw new Error("Workbook has no styles.");
  const doc = book.read(
      path.path.startsWith("/") ? path.path.slice(1) : "xl/" + path.path,
    ),
    root = doc.documentElement!;
  const append = (section: string, body: string) => {
    const parent = elements(root, section)[0];
    if (!parent) throw new Error("Unsupported workbook styles.");
    const index = parent.childNodes.length
      ? Array.from(parent.childNodes).filter((n) => n.nodeType === 1).length
      : 0;
    parent.appendChild(doc.importNode(xml(body).documentElement!, true));
    parent.setAttribute("count", String(index + 1));
    return index;
  };
  const font = append(
    "fonts",
    `<font xmlns="${NS.sheet}"><sz val="10"/><color rgb="FF334155"/><name val="Arial"/></font>`,
  );
  const bold = append(
    "fonts",
    `<font xmlns="${NS.sheet}"><b/><sz val="10"/><color rgb="FF475569"/><name val="Arial"/></font>`,
  );
  const fill = append(
    "fills",
    `<fill xmlns="${NS.sheet}"><patternFill patternType="solid"><fgColor rgb="FFE4EAF0"/><bgColor indexed="64"/></patternFill></fill>`,
  );
  const xf = (num: number, header = false) =>
    append(
      "cellXfs",
      `<xf xmlns="${NS.sheet}" numFmtId="${num}" fontId="${header ? bold : font}" fillId="${header ? fill : 0}" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    );
  const format = (code: string) => {
    const existing = elements(root, "numFmt").find(
      (n) => n.getAttribute("formatCode") === code,
    );
    if (existing) return Number(existing.getAttribute("numFmtId"));
    let formats = elements(root, "numFmts")[0];
    if (!formats) {
      formats = doc.createElementNS(NS.sheet, "numFmts");
      root.insertBefore(formats, root.firstChild);
    }
    const id =
      Math.max(
        163,
        ...elements(root, "numFmt").map((n) =>
          Number(n.getAttribute("numFmtId")),
        ),
      ) + 1;
    add(formats, "numFmt", { numFmtId: id, formatCode: code });
    formats.setAttribute("count", String(elements(formats, "numFmt").length));
    return id;
  };
  const result = {
    body: xf(0),
    header: xf(0, true),
    date: xf(format("yyyy-mm-dd")),
    factor: xf(format("0.0%")),
  };
  book.write(
    path.path.startsWith("/") ? path.path.slice(1) : "xl/" + path.path,
    doc,
  );
  return result;
}
