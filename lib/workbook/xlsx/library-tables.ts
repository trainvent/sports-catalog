import { colIndex, column } from "../scoring/types.ts";
import {
  XlsxPackage,
  NS,
  add,
  elements,
  target,
  relPath,
  xml,
  type Sheet,
  type Table,
} from "./package.ts";
export const range = (t: Table) => {
  const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(t.ref);
  if (!m) throw new Error("Unsupported Library table range.");
  return {
    col: colIndex(m[1]!),
    first: Number(m[2]),
    end: colIndex(m[3]!),
    last: Number(m[4]),
  };
};
export function resize(book: XlsxPackage, t: Table, last: number) {
  const r = range(t);
  t.ref = `${column(r.col)}${r.first}:${column(r.end)}${last}`;
  t.doc.documentElement!.setAttribute("ref", t.ref);
  for (const n of elements(t.doc, "autoFilter")) n.setAttribute("ref", t.ref);
  const info = book.info.tables.find((i) => i.name === t.name)!;
  info.ref = t.ref;
}
function overlaps(
  ref: string,
  col: number,
  end: number,
  first: number,
  last: number,
) {
  const match = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(ref);
  if (!match) throw new Error("Unsupported merged cell range.");
  return (
    col <= colIndex(match[3] ?? match[1]!) &&
    end >= colIndex(match[1]!) &&
    first <= Number(match[4] ?? match[2]) &&
    last >= Number(match[2])
  );
}
export function available(book: XlsxPackage, t: Table, row: number) {
  const r = range(t);
  return (
    !elements(t.sheet.doc, "mergeCell").some((m) =>
      overlaps(m.getAttribute("ref")!, r.col, r.end, row, row),
    ) &&
    Array.from({ length: r.end - r.col + 1 }, (_, i) => r.col + i).every(
      (c) => {
        const value = t.sheet.values[row - 1]?.[c];
        return (
          (value === undefined || value === null || value === "") &&
          !t.sheet.formulas?.[row - 1]?.[c]
        );
      },
    ) &&
    !book.tables.some(
      (other) =>
        other !== t &&
        other.sheet === t.sheet &&
        row >= range(other).first &&
        row <= range(other).last &&
        r.col <= range(other).end &&
        r.end >= range(other).col,
    )
  );
}
export function createTable(
  book: XlsxPackage,
  sheet: Sheet,
  name: string,
  col: number,
  row: number,
  headers: string[],
): Table {
  const end = col + headers.length - 1;
  if (
    elements(sheet.doc, "mergeCell").some((m) =>
      overlaps(m.getAttribute("ref")!, col, end, row, row + 1),
    ) ||
    book.tables.some(
      (t) => t.sheet === sheet && overlaps(t.ref, col, end, row, row + 1),
    )
  )
    throw new Error(`No free space for ${name}.`);
  if (
    Array.from(
      { length: headers.length },
      (_, i) => sheet.values[row - 1]?.[col + i],
    ).some((v) => v !== null && v !== undefined && v !== "")
  )
    throw new Error(`No free space for ${name}.`);
  let id =
    Math.max(
      0,
      ...book.tables.map((t) =>
        Number(t.doc.documentElement!.getAttribute("id")),
      ),
    ) + 1;
  while (book.parts[`xl/tables/catalog-library-${id}.xml`]) id++;
  const path = `xl/tables/catalog-library-${id}.xml`,
    ref = `${column(col)}${row}:${column(end)}${row + 1}`;
  const doc = xml(
    `<table xmlns="${NS.sheet}" id="${id}" name="${name}" displayName="${name}" ref="${ref}"><tableColumns count="${headers.length}"/><tableStyleInfo name="TableStyleLight1" showRowStripes="1"/></table>`,
  );
  headers.forEach((h, i) => {
    add(elements(doc, "tableColumns")[0]!, "tableColumn", {
      id: i + 1,
      name: h,
    });
    book.set(sheet, row, col + i, h);
  });
  const rel = book.parts[relPath(sheet.path)]
    ? book.read(relPath(sheet.path))
    : xml(`<Relationships xmlns="${NS.rel}"/>`);
  const rid = `catalogLibrary${id}`;
  add(
    rel.documentElement!,
    "Relationship",
    {
      Id: rid,
      Type: NS.office + "/table",
      Target: "../tables/" + path.split("/").at(-1),
    },
    NS.rel,
  );
  book.write(relPath(sheet.path), rel);
  let parts = elements(sheet.doc, "tableParts")[0];
  if (!parts) parts = add(sheet.doc.documentElement!, "tableParts");
  const part = add(parts, "tablePart");
  part.setAttributeNS(NS.office, "r:id", rid);
  parts.setAttribute("count", String(elements(parts, "tablePart").length));
  const types = book.read("[Content_Types].xml");
  add(
    types.documentElement!,
    "Override",
    {
      PartName: "/" + path,
      ContentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml",
    },
    NS.content,
  );
  book.write("[Content_Types].xml", types);
  const t = { path, doc, sheet, name, ref, headers };
  book.tables.push(t);
  book.info.tables.push({ name, sheet: sheet.name, ref, headers });
  if (!available(book, t, row + 1))
    throw new Error(`No free space for ${name}.`);
  return t;
}
export function provenance(
  book: XlsxPackage,
  release: string,
  records: { id: string; metadata: unknown }[],
) {
  const relation = book
      .relationships("")
      .find((r) => r.type.endsWith("/custom-properties") && !r.external),
    path = relation ? target("", relation.path) : "docProps/custom.xml";
  const doc = relation
    ? book.read(path)
    : xml(`<Properties xmlns="${NS.custom}" xmlns:vt="${NS.vt}"/>`);
  const name = "SportsCatalog.Export.BrowserCompletion";
  for (const p of elements(doc, "property", NS.custom))
    if (p.getAttribute("name") === name) p.parentNode!.removeChild(p);
  const pid =
    Math.max(
      1,
      ...elements(doc, "property", NS.custom).map((n) =>
        Number(n.getAttribute("pid")),
      ),
    ) + 1;
  const p = add(
    doc.documentElement!,
    "property",
    { fmtid: "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}", pid, name },
    NS.custom,
  );
  add(p, "vt:lpwstr", {}, NS.vt).textContent = JSON.stringify({
    scope: "selected catalogue rows only",
    versions: { catalogRelease: release, generator: "browser-completion-1" },
    rows: records,
    workouts: Object.entries(book.info.workouts ?? {}).map(([key, v]) => ({
      key,
      ...v,
    })),
  });
  book.write(path, doc);
  if (!relation) {
    const rels = book.read("_rels/.rels");
    add(
      rels.documentElement!,
      "Relationship",
      {
        Id: "catalogCompletionProperties",
        Type: NS.office + "/custom-properties",
        Target: path,
      },
      NS.rel,
    );
    book.write("_rels/.rels", rels);
    const types = book.read("[Content_Types].xml");
    add(
      types.documentElement!,
      "Override",
      {
        PartName: "/" + path,
        ContentType:
          "application/vnd.openxmlformats-officedocument.custom-properties+xml",
      },
      NS.content,
    );
    book.write("[Content_Types].xml", types);
  }
}
