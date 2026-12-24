import { add, elements, XLSX_LIMITS, type Sheet, type XlsxPackage } from "./package.ts";
import { column, type Cell } from "../scoring/types.ts";
import type { styles } from "./scoring-layout.ts";

const labels = {
  de: {
    title: "Planübersicht", metric: "Kennzahl", value: "Wert",
    rows: ["Geplante Einheiten", "Erledigte Einheiten", "Erfasste manuelle Minuten", "Erfasste Leistung (%)"],
  },
  en: {
    title: "Plan summary", metric: "Metric", value: "Value",
    rows: ["Planned sessions", "Completed sessions", "Recorded manual minutes", "Recorded performance (%)"],
  },
};
const heights = { section: 23, header: 26, metric: 47 };

export function writeSummary(
  book: XlsxPackage, strategy: Sheet, base: ReturnType<typeof styles>,
  diary: string, sessions: number, done: number, yes: string,
) {
  const text = labels[strategy.name === "Strategie" ? "de" : "en"];
  const colors = base.calculations!;
  const start = strategy.values.length + 2;
  const last = start + 1 + text.rows.length;
  if (last > XLSX_LIMITS.rows) throw new Error("No space for the plan summary.");
  const range = (letter: string) => diary + letter + "3:" + letter + (sessions + 2);
  const status = range(column(done));
  const confirmed = `--(((${status}="${yes}")+(${status}="x")+(${status}=1)+(${status}=TRUE()))>0)`;
  const performance = range("H");
  const values: [Cell, string][] = [
    [sessions, `COUNTA(${range("A")})`],
    [0, `SUMPRODUCT(${confirmed})`],
    ["", `IF(B${start + 3}=0,"",SUMPRODUCT(${confirmed},${range("F")}))`],
    ["", `IF(COUNT(${performance})=0,"",MEDIAN(${performance}))`],
  ];
  book.set(strategy, start, 0, text.title, undefined, colors.section);
  const merges = elements(strategy.doc, "mergeCells")[0]!;
  add(merges, "mergeCell", { ref: "A" + start + ":B" + start });
  merges.setAttribute("count", String(elements(merges, "mergeCell").length));
  book.set(strategy, start + 1, 0, text.metric, undefined, base.header);
  book.set(strategy, start + 1, 1, text.value, undefined, base.header);
  values.forEach(([value, formula], i) => {
    const row = start + 2 + i;
    const style = (i % 2 ? colors.odd : colors.even).body;
    book.set(strategy, row, 0, text.rows[i]!, undefined, style);
    book.set(strategy, row, 1, value, "=" + formula, style);
  });
  for (const row of elements(strategy.doc, "row")) {
    const index = Number(row.getAttribute("r"));
    if (index < start || index > last) continue;
    row.setAttribute("ht", String(index === start ? heights.section : index === start + 1 ? heights.header : heights.metric));
    row.setAttribute("customHeight", "1");
  }
  elements(strategy.doc, "dimension")[0]?.setAttribute("ref", "A1:J" + last);
}
