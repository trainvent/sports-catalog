import { zipSync, strFromU8, strToU8 } from "fflate";
import type { Document } from "@xmldom/xmldom";
import {
  colIndex,
  column,
  type Cell,
  type PackageInfo,
  type SheetInput,
} from "../scoring/types.ts";
import { NS, xml, elements, serialize, add, target, relPath } from "./xml.ts";
import { workbookAliases } from "../display-names.ts";
import { XLSX_LIMITS, unpack } from "./zip.ts";
export {
  NS,
  xml,
  elements,
  serialize,
  add,
  target,
  relPath,
  escape,
} from "./xml.ts";
export { XLSX_LIMITS, unpack } from "./zip.ts";
export interface Sheet extends SheetInput {
  path: string;
  doc: Document;
}
export interface Table {
  path: string;
  doc: Document;
  sheet: Sheet;
  name: string;
  ref: string;
  headers: string[];
}
export class XlsxPackage {
  parts: Record<string, Uint8Array>;
  sheets: Sheet[] = [];
  tables: Table[] = [];
  info: PackageInfo = {
    tables: [],
    aliases: {},
    conventions: {},
    workouts: {},
  };
  constructor(bytes: Uint8Array) {
    this.parts = unpack(bytes);
    const shared = this.parts["xl/sharedStrings.xml"]
      ? elements(this.read("xl/sharedStrings.xml"), "si").map((si) =>
          elements(si, "t")
            .map((t) => t.textContent ?? "")
            .join(""),
        )
      : [];
    const workbook = this.read("xl/workbook.xml"),
      rels = this.relationships("xl/workbook.xml");
    let cellCount = 0;
    for (const node of elements(workbook, "sheet")) {
      const relationship = rels.find(
        (r) => r.id === node.getAttributeNS(NS.office, "id"),
      );
      if (
        !relationship ||
        !relationship.type.endsWith("/worksheet") ||
        relationship.external
      )
        throw new Error("Unsupported workbook sheet relationship.");
      const path = target("xl/workbook.xml", relationship.path),
        doc = this.read(path),
        values: Cell[][] = [],
        formulas: (string | null)[][] = [];
      for (const c of elements(doc, "c")) {
        const match = /^([A-Z]+)([1-9]\d*)$/.exec(c.getAttribute("r") ?? "");
        if (!match) throw new Error("Invalid cell address.");
        const row = Number(match[2]) - 1,
          col = colIndex(match[1]!);
        if (
          row >= XLSX_LIMITS.rows ||
          col >= XLSX_LIMITS.columns ||
          ++cellCount > XLSX_LIMITS.cells
        )
          throw new Error("Workbook exceeds cell limits.");
        values[row] ??= [];
        formulas[row] ??= [];
        if (values[row]![col] !== undefined)
          throw new Error("Duplicate workbook cell.");
        const t = c.getAttribute("t"),
          raw = elements(c, "v")[0]?.textContent ?? "";
        const value: Cell =
          t === "s"
            ? (shared[Number(raw)] ?? null)
            : t === "inlineStr"
              ? elements(c, "t")
                  .map((t) => t.textContent ?? "")
                  .join("")
              : t === "b"
                ? raw === "1"
                : t === "str" || t === "e" || t === "d"
                  ? raw
                  : raw === ""
                    ? null
                    : Number(raw);
        if (typeof value === "number" && !Number.isFinite(value))
          throw new Error("Invalid numeric cell.");
        values[row]![col] = value;
        const f = elements(c, "f")[0];
        if (f) {
          if (
            f.hasAttribute("t") &&
            f.getAttribute("t") !== "normal" &&
            !(
              f.getAttribute("t") === "array" &&
              f.getAttribute("ref") === c.getAttribute("r")
            )
          )
            throw new Error(
              "Shared or array formulas must be saved as ordinary formulas first.",
            );
          formulas[row]![col] = "=" + (f.textContent ?? "");
        }
      }
      for (let r = 0; r < values.length; r++) {
        values[r] ??= [];
        formulas[r] ??= [];
      }
      const sheet: Sheet = {
        name: node.getAttribute("name")!,
        path,
        doc,
        values,
        formulas,
      };
      this.sheets.push(sheet);
      for (const rel of this.relationships(path).filter(
        (r) => r.type.endsWith("/table") && !r.external,
      )) {
        const path = target(sheet.path, rel.path),
          doc = this.read(path),
          root = doc.documentElement!;
        const table = {
          path,
          doc,
          sheet,
          name: root.getAttribute("name")!,
          ref: root.getAttribute("ref")!,
          headers: elements(root, "tableColumn").map((c) =>
            c.getAttribute("name")!,
          ),
        };
        this.tables.push(table);
        this.info.tables.push({
          name: table.name,
          sheet: sheet.name,
          ref: table.ref,
          headers: table.headers,
        });
      }
    }
    for (const rel of this.relationships("").filter(
      (r) => r.type.endsWith("/custom-properties") && !r.external,
    ))
      for (const prop of elements(
        this.read(target("", rel.path)),
        "property",
        NS.custom,
      )) {
        if (!prop.getAttribute("name")?.startsWith("SportsCatalog.Export."))
          continue;
        const data = JSON.parse(prop.textContent ?? "{}");
        for (const workout of data.workouts ?? [])
          if (
            typeof workout.key === "string" &&
            typeof workout.compositeId === "string"
          )
            this.info.workouts![workout.key] = {
              compositeId: workout.compositeId,
            };
        for (const row of data.rows ?? []) {
          const aliases = row.metadata?.workbookAliases ?? [];
          if (
            typeof row.id !== "string" ||
            !Array.isArray(aliases) ||
            aliases.some(
              (a: unknown) => typeof a !== "string" || a.length > 1000,
            )
          )
            throw new Error("Invalid workbook aliases.");
          this.info.aliases[row.id] = [
            ...(this.info.aliases[row.id] ?? []),
            ...aliases,
          ];
          this.info.conventions![row.id] = row.metadata?.source ?? {};
        }
      }
    for (const [id, names] of Object.entries(this.info.aliases))
      this.info.aliases[id] = workbookAliases(id, names);
  }
  read(path: string): Document {
    const bytes = this.parts[path];
    if (!bytes) throw new Error(`Missing workbook part: ${path}`);
    return xml(strFromU8(bytes));
  }
  write(path: string, doc: Document | string) {
    this.parts[path] = strToU8(typeof doc === "string" ? doc : serialize(doc));
  }
  relationships(base: string) {
    const path = base ? relPath(base) : "_rels/.rels";
    return this.parts[path]
      ? elements(this.read(path), "Relationship", NS.rel).map((r) => ({
          id: r.getAttribute("Id")!,
          type: r.getAttribute("Type")!,
          path: r.getAttribute("Target")!,
          external: r.getAttribute("TargetMode") === "External",
        }))
      : [];
  }
  set(
    sheet: Sheet,
    row: number,
    col: number,
    value: Cell,
    formula?: string,
    style?: number,
  ) {
    let data = elements(sheet.doc, "sheetData")[0];
    if (!data) throw new Error("Missing sheet data.");
    let r = elements(data, "row").find(
      (r) => r.getAttribute("r") === String(row),
    );
    if (!r) {
      r = sheet.doc.createElementNS(NS.sheet, "row");
      r.setAttribute("r", String(row));
      const next = elements(data, "row").find(
        (r) => Number(r.getAttribute("r")) > row,
      );
      data.insertBefore(r, next ?? null);
    }
    const ref = column(col) + row;
    let c = elements(r, "c").find((c) => c.getAttribute("r") === ref);
    if (!c) {
      c = sheet.doc.createElementNS(NS.sheet, "c");
      c.setAttribute("r", ref);
      const next = elements(r, "c").find(
        (c) => colIndex(c.getAttribute("r")!.replace(/\d+/, "")) > col,
      );
      r.insertBefore(c, next ?? null);
    }
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute("t");
    if (style !== undefined) c.setAttribute("s", String(style));
    if (formula) {
      add(c, "f").textContent = formula.replace(/^=/, "");
      if (typeof value === "string") c.setAttribute("t", "str");
    }
    if (typeof value === "string" && !formula) {
      c.setAttribute("t", "inlineStr");
      add(add(c, "is"), "t", { "xml:space": "preserve" }).textContent = value;
    } else if (value !== null) {
      if (typeof value === "boolean") c.setAttribute("t", "b");
      add(c, "v").textContent = String(
        typeof value === "boolean" ? Number(value) : value,
      );
    }
    sheet.values[row - 1] ??= [];
    sheet.values[row - 1]![col] = value;
    sheet.formulas ??= [];
    sheet.formulas[row - 1] ??= [];
    sheet.formulas[row - 1]![col] = formula ?? null;
  }
  save() {
    for (const sheet of this.sheets) {
      const dimension = elements(sheet.doc, "dimension")[0];
      if (dimension) {
        const last = /([A-Z]+)([0-9]+)$/.exec(dimension.getAttribute("ref") ?? "");
        const row = Math.max(last ? Number(last[2]) : 1, sheet.values.length);
        const col = sheet.values.reduce(
          (max, cells) => Math.max(max, cells.length - 1),
          last ? colIndex(last[1]!) : 0,
        );
        dimension.setAttribute("ref", `A1:${column(col)}${row}`);
      }
      this.write(sheet.path, sheet.doc);
    }
    for (const table of this.tables) this.write(table.path, table.doc);
    return zipSync(this.parts, { level: 6 });
  }
}
