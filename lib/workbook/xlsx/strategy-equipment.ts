import { catalogEquipmentId, equipmentKey } from "./equipment.ts";
import { ReviewRequired, type Choice } from "./library.ts";
import { elements, type XlsxPackage } from "./package.ts";
import { targetsIndex } from "./strategy-phases.ts";
import type { DiaryPlan } from "./strategy-plan.ts";

export const KG_PER_LB = 0.45359237;
export type LoadEquipment = { id: string; name: { en: string; de?: string } };
const ranges = new Map([
  ["weighted-vest", {min: 6, max: 10}],
  ["dip-belt", {min: 5, max: 80}],
]);
const labels = {
  de: { heading: "Zusatzausrüstung", missing: "Keine passende Ausrüstung", check: "Ausrüstung prüfen" },
  en: { heading: "Added equipment", missing: "No matching equipment", check: "Check equipment" },
};

export function assignEquipment(book: XlsxPackage, plan: DiaryPlan, choices: Record<string, string>, devices: LoadEquipment[]) {
  const { strategy, library, de, unit, sessions, blockByTargetRow } = plan;
  const lang = de ? "de" : "en";
  const text = labels[lang];
  const targets = new Map(sessions.flatMap(s => s.targets.filter(t => t.weight > 0).map(t => [t.row, t] as const)));
  const assigned = new Map<number, string>();
  if (!targets.size) return assigned;
  const display = (kg: number) => unit === "kg" ? kg : Number((kg / KG_PER_LB).toFixed(2));
  const defaults = [...ranges].flatMap(([id, range]) => {
    const item = devices.find(device => device.id === id);
    return item ? [{item, ...range}] : [];
  });
  const options = defaults.map(({item, min, max}) => {
    const index = library.values.findIndex((r,i) => i >= 2 && equipmentKey(String(r[16] ?? "")) === item.id);
    const cells = library.values[index];
    const name = String(cells?.[13] || item.name[lang] || item.name.en);
    const low = cells?.[14] ?? display(min);
    const high = cells?.[15] ?? display(max);
    if (typeof low !== "number" || typeof high !== "number" || low < 0 || high < low ||
        library.values.some((r,i) => i >= 2 && i !== index && (equipmentKey(String(r[16] ?? "")) === item.id || r[13] === name)))
      throw new Error(text.check + " · " + name);
    return { id: item.id, name, low, high, index };
  });
  const pending = new Map<string, Choice>();
  const styles = new Map(elements(strategy.doc, "c").map(c => [c.getAttribute("r"), Number(c.getAttribute("s"))]));
  const put = (row: number, value: string | null, formula?: string) => {
    if (strategy.values[row - 1]?.[8] != null || strategy.formulas?.[row - 1]?.[8])
      throw new Error(strategy.name + "!I" + row + " · " + text.check);
    book.set(strategy, row, 8, value, formula, styles.get("G" + row));
  };
  for (const [row, target] of targets) {
    const exercise = library.values[target.source - 1]!;
    const key = "load:" + exercise[11] + ":" + target.weight;
    const label = exercise[0] + " · " + target.weight + " " + unit;
    const candidates = options.filter(o => target.weight >= o.low && target.weight <= o.high);
    if (!candidates.length) throw new Error(text.missing + " · " + label);
    const selected = candidates.find(o => o.id === equipmentKey(choices[key] ?? choices.default ?? ""));
    if (!selected) {
      pending.set(key, {key, label, candidates: candidates.map(o => ({
        id: o.id, name: o.name + " (" + o.low + "–" + o.high + " " + unit + ")",
      }))});
      continue;
    }
    if (selected.index < 0) {
      let i = 2;
      while (library.values[i]?.[13] || library.values[i]?.[16]) i++;
      if ([library.values, library.formulas].some(rows => rows?.[i]?.slice(13,18).some(v => v != null && v !== "")))
        throw new Error(text.check + " · " + library.name + "!N" + (i + 1));
      selected.index = i;
    }
    const n = selected.index + 1;
    [selected.name, selected.low, selected.high, catalogEquipmentId(selected.id)].forEach((value,i) => {
      if ((i === 3 || library.values[n - 1]?.[13+i] == null) && !library.formulas?.[n - 1]?.[13+i])
        book.set(library, n, 13+i, value);
    });
    assigned.set(row, selected.name);
    put(row, selected.name, "='" + library.name + "'!$N$" + n);
  }
  if (pending.size) throw new ReviewRequired([...pending.values()]);
  const headingRows = new Set([targetsIndex(strategy) + 1]);
  for (const row of blockByTargetRow.keys()) {
    if (!assigned.has(row)) put(row, null);
    if (strategy.values[row - 2]?.[3] === (de ? "Sätze" : "Sets")) {
      put(row - 1, text.heading);
      headingRows.add(row - 2);
    }
  }
  for (const merge of elements(strategy.doc, "mergeCell")) {
    const match = /^A(\d+):H\1$/.exec(merge.getAttribute("ref") ?? "");
    if (match && headingRows.has(Number(match[1]))) {
      merge.setAttribute("ref", `A${match[1]}:I${match[1]}`);
    }
  }
  return assigned;
}
