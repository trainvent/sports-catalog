import {
  address,
  exerciseFormulas,
  sessionFormulas,
  scoringNames,
} from "../scoring/formulas.ts";
import { exerciseValues, sessionValues } from "../scoring/values.ts";
import { positionScoringPlan, SCORING_SPACER_ROWS } from "../scoring/block-layout.ts";
import { buildScoringPlan } from "../scoring/plan.ts";
import { label } from "../scoring/labels.ts";
import { colIndex, type Bindings, type Cell } from "../scoring/types.ts";
import {
  XlsxPackage,
  NS,
  add,
  elements,
  escape,
  relPath,
  xml,
  type Sheet,
} from "./package.ts";

import { HEADERS, SUMMARY, WIDTHS, MIME, SCORING_TAB_COLOR, styles } from "./scoring-layout.ts";
import {isDynamicScoring,writeDynamicScoring} from './dynamic-scoring.ts';
import {isStagedStrategy,writeStagedScoring} from './staged-scoring.ts';
export function writeScoring(book: XlsxPackage, bindings: Bindings = { version: 1 }) {
  return isDynamicScoring(book) ? writeDynamicScoring(book, bindings, writeStaticScoring) : writeStaticScoring(book, bindings);
}

function writeStaticScoring(
  book: XlsxPackage,
  bindings: Bindings = { version: 1 },
) {
  if(isStagedStrategy(book))return writeStagedScoring(book,bindings);
  const plan = positionScoringPlan(buildScoringPlan(book.sheets, book.info, bindings)),
    style = styles(book);
  const workbook = book.read("xl/workbook.xml"),
    rels = book.read("xl/_rels/workbook.xml.rels"),
    types = book.read("[Content_Types].xml");
  let scoring = book.sheets.find((s) => s.name === plan.scoringName);
  const override = (path: string, mime: string) => {
    if (
      !elements(types, "Override", NS.content).some(
        (n) => n.getAttribute("PartName") === "/" + path,
      )
    )
      add(
        types.documentElement!,
        "Override",
        { PartName: "/" + path, ContentType: mime },
        NS.content,
      );
  };
  if (!scoring) {
    let index = 1;
    while (book.parts[`xl/worksheets/catalog-score-${index}.xml`]) index++;
    const path = `xl/worksheets/catalog-score-${index}.xml`,
      id = `catalogScoring${index}`;
    const sheetId =
      Math.max(
        ...elements(workbook, "sheet").map((n) =>
          Number(n.getAttribute("sheetId")),
        ),
      ) + 1;
    const n = add(elements(workbook, "sheets")[0]!, "sheet", {
      name: plan.scoringName,
      sheetId,
    });
    n.setAttributeNS(NS.office, "r:id", id);
    add(
      rels.documentElement!,
      "Relationship",
      { Id: id, Type: NS.office + "/worksheet", Target: path.slice(3) },
      NS.rel,
    );
    scoring = {
      name: plan.scoringName,
      path,
      doc: xml(`<worksheet xmlns="${NS.sheet}"/>`),
      values: [],
      formulas: [],
    };
    book.sheets.push(scoring);
    override(path, MIME.sheet);
  }
  for (const rel of book.relationships(scoring.path))
    if (!rel.type.endsWith("/table"))
      throw new Error(
        "Scoring contains unsupported attached objects. Remove them before rebuilding this sheet.",
      );
  const old = book.tables.filter((t) => t.sheet === scoring);
  for (const t of old) {
    delete book.parts[t.path];
    for (const n of elements(types, "Override", NS.content))
      if (n.getAttribute("PartName") === "/" + t.path)
        n.parentNode!.removeChild(n);
  }
  book.tables = book.tables.filter((t) => t.sheet !== scoring);
  book.info.tables = book.info.tables.filter((t) => t.sheet !== scoring!.name);
  if (
    book.tables.some((t) =>
      ["TrainingScoring", "TrainingSessionScoring"].includes(t.name),
    )
  )
    throw new Error("Scoring table names are already used on another sheet.");
  const last = Math.max(...plan.sessions.map(session => session.last)) + SCORING_SPACER_ROWS,
    lastSession = plan.sessions.length + 2;
  const existingTabColor = elements(scoring.doc, "tabColor")[0];
  scoring.doc = xml(
    `<worksheet xmlns="${NS.sheet}" xmlns:r="${NS.office}"><sheetPr><tabColor rgb="${SCORING_TAB_COLOR}"/></sheetPr><dimension ref="A1:X${Math.max(last, lastSession)}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="32" outlineLevelCol="1"/><cols>${WIDTHS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${i === 15 || i === 16 ? ' hidden="1" outlineLevel="1"' : i === 17 ? ' collapsed="1"' : ""}/>`).join("")}</cols><sheetData/><mergeCells count="2"><mergeCell ref="A1:Q1"/><mergeCell ref="S1:X1"/></mergeCells><tableParts count="2"><tablePart r:id="catalogTable1"/><tablePart r:id="catalogTable2"/></tableParts></worksheet>`,
  );
  if (existingTabColor) {
    const tabColor = elements(scoring.doc, "tabColor")[0]!;
    tabColor.parentNode!.replaceChild(scoring.doc.importNode(existingTabColor, true), tabColor);
  }
  scoring.values = [];
  scoring.formulas = [];
  book.set(
    scoring,
    1,
    0,
    label("Exercise calculations", plan.language),
    undefined,
    style.header,
  );
  book.set(
    scoring,
    1,
    18,
    label("Session summary", plan.language),
    undefined,
    style.header,
  );
  HEADERS.forEach((s, c) =>
    book.set(scoring!, 2, c, label(s, plan.language), undefined, style.header),
  );
  SUMMARY.forEach((s, c) =>
    book.set(
      scoring!,
      2,
      c + 18,
      label(s, plan.language),
      undefined,
      style.header,
    ),
  );
  for (const session of plan.sessions)
    for (let r = session.first; r <= session.last + SCORING_SPACER_ROWS; r++)
      for (let c = 0; c < HEADERS.length; c++)
        book.set(scoring, r, c, null, undefined, c === 0 ? style.date : c === 11 ? style.factor : style.body);
  const cache = new Map<number, Record<string, Cell>>();
  for (const row of plan.rows) {
    const values = exerciseValues(plan, row),
      formulas = exerciseFormulas(plan, row);
    cache.set(row.row, values);
    for (const [col, value] of Object.entries(values))
      book.set(
        scoring,
        row.row,
        colIndex(col),
        value,
        formulas[col],
        col === "A" ? style.date : col === "L" ? style.factor : style.body,
      );
  }
  const managed = new Set<string>();
  for (const session of plan.sessions) {
    const values = sessionValues(plan, session, cache),
      formulas = sessionFormulas(plan, session);
    for (const [col, value] of Object.entries(values))
      book.set(
        scoring,
        session.row,
        colIndex(col),
        value,
        formulas[col],
        col === "S" ? style.date : style.body,
      );
    const daily = book.sheets.find((s) => s.name === plan.daily.name)!;
    for (const [col, out] of [
      [plan.plannedIntensity, "U"],
      [plan.performance, "V"],
    ] as const)
      if (col !== undefined) {
        book.set(
          daily,
          session.dailyRow,
          col,
          values[out]!,
          `=${address(scoring.name, colIndex(out), session.row)}`,
        );
        managed.add(`${daily.name}/${session.dailyRow - 1}/${col}`);
      }
  }
  for (const s of book.sheets.filter((s) => s !== scoring))
    for (let r = 0; r < (s.formulas?.length ?? 0); r++)
      for (let c = 0; c < (s.formulas?.[r]?.length ?? 0); c++) {
        const f = s.formulas?.[r]?.[c];
        if (!f || managed.has(`${s.name}/${r}/${c}`)) continue;
        const name = plan.scoringName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(
          `(?:'${name}'|${name})!\\$?V\\$?3:\\$?V\\$?\\d+`,
          "g",
        );
        const updated = f.replace(
          pattern,
          `TrainingSessionScoring[${label("Performance", plan.language)}]`,
        );
        if (new RegExp(`(?:'${name}'|${name})!`, "i").test(updated))
          throw new Error(
            `Unsupported external Scoring reference at ${s.name}, row ${r + 1}.`,
          );
        if (
          updated !== f ||
          updated.includes("TrainingSessionScoring[") ||
          updated.includes("TrainingScoring[")
        )
          book.set(s, r + 1, c, null, updated);
      }
  const tableRels = xml(`<Relationships xmlns="${NS.rel}"/>`);
  let id =
    Math.max(
      0,
      ...book.tables.map((t) =>
        Number(t.doc.documentElement!.getAttribute("id")),
      ),
    ) + 1;
  for (const [index, name, ref, headers] of [
    [1, "TrainingScoring", `A2:Q${last}`, HEADERS],
    [2, "TrainingSessionScoring", `S2:X${lastSession}`, SUMMARY],
  ] as const) {
    while (book.parts[`xl/tables/catalog-score-${id}.xml`]) id++;
    const path = `xl/tables/catalog-score-${id}.xml`;
    const doc = xml(
      `<table xmlns="${NS.sheet}" id="${id++}" name="${name}" displayName="${name}" ref="${ref}" totalsRowShown="0"><tableColumns count="${headers.length}">${headers.map((h, i) => `<tableColumn id="${i + 1}" name="${escape(label(h, plan.language))}"/>`).join("")}</tableColumns><tableStyleInfo name="TableStyleLight1" showRowStripes="0"/></table>`,
    );
    book.tables.push({
      path,
      doc,
      sheet: scoring,
      name,
      ref,
      headers: headers.map((h) => label(h, plan.language)),
    });
    override(path, MIME.table);
    add(
      tableRels.documentElement!,
      "Relationship",
      {
        Id: `catalogTable${index}`,
        Type: NS.office + "/table",
        Target: "../tables/" + path.split("/").at(-1),
      },
      NS.rel,
    );
  }
  book.write(relPath(scoring.path), tableRels);
  let names = elements(workbook, "definedNames")[0];
  if (!names) {
    names = workbook.createElementNS(NS.sheet, "definedNames");
    const before = elements(workbook, "calcPr")[0];
    workbook.documentElement!.insertBefore(names, before ?? null);
  }
  for (const n of elements(names, "definedName"))
    if (
      /^Score(?:Exercises|Workouts)(?:Units|Difficulty|Factor)$/.test(
        n.getAttribute("name") ?? "",
      )
    )
      names.removeChild(n);
  for (const [name, formula] of Object.entries(scoringNames(plan)))
    add(names, "definedName", { name }).textContent = formula.slice(1);
  let calc = elements(workbook, "calcPr")[0];
  if (!calc) calc = add(workbook.documentElement!, "calcPr");
  calc.setAttribute("calcMode", "auto");
  calc.setAttribute("fullCalcOnLoad", "1");
  calc.setAttribute("forceFullCalc", "1");
  for (const n of elements(rels, "Relationship", NS.rel))
    if (n.getAttribute("Type")?.endsWith("/calcChain")) {
      const path = n.getAttribute("Target")!;
      delete book.parts[path.startsWith("/") ? path.slice(1) : "xl/" + path];
      n.parentNode!.removeChild(n);
    }
  for (const n of elements(types, "Override", NS.content))
    if (n.getAttribute("ContentType")?.endsWith("calcChain+xml"))
      n.parentNode!.removeChild(n);
  for (const r of elements(scoring.doc, "row")) {
    r.setAttribute(
      "ht",
      r.getAttribute("r") === "1"
        ? "24"
        : r.getAttribute("r") === "2"
          ? "48"
          : "32",
    );
    r.setAttribute("customHeight", "1");
  }
  book.write("xl/workbook.xml", workbook);
  book.write("xl/_rels/workbook.xml.rels", rels);
  book.write("[Content_Types].xml", types);
  return {
    ok: true,
    version: 1,
    calculations: plan.rows.length,
    sessions: plan.sessions.length,
    complete: !plan.warnings.length,
    warnings: plan.warnings,
    rows: plan.rows.map((r) => ({
      dailyRow: r.dailyRow,
      group: r.group,
      exerciseId: r.definition.id,
      targets: r.targets,
      unit: r.definition.unit,
      scoringRow: r.row,
    })),
    sessionRows: plan.sessions,
  };
}
