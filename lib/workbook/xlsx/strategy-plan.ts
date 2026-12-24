import { applyStrategyUnit } from "./strategy-unit.ts";
import { LIMITS, normalize } from "../scoring/types.ts";
import { XlsxPackage } from "./package.ts";
import { phaseWeeks, targetsIndex, writeTargets } from "./strategy-phases.ts";
import { readLinkedStrategy } from "./strategy.ts";

export interface Target {
  row: number;
  source: number;
  sets: number;
  start: number;
  goal: number;
}
export interface Circuit {
  row: number;
  stations: number[];
}
export interface Session {
  day: number;
  week: number;
  part: number;
  targets: Target[];
  circuits: Circuit[];
  step: number;
  span: number;
}

const DAY = 86400000;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const WEEK = 7;
const LAST_EXCEL_DATE = 2958465;

export function planSessions(book: XlsxPackage) {
  const [strategy, library] = book.sheets;
  if (book.sheets.length !== 2 || !strategy || !library || targetsIndex(strategy) < 0)
    throw new Error(
      "Use a two-sheet catalogue workbook with training targets. Keep existing logs separately.",
    );
  const de = strategy.name === "Strategie";
  if (
    strategy.name !== (de ? "Strategie" : "Strategy") ||
    library.name !== (de ? "Übungsbibliothek" : "Library")
  )
    throw new Error("Expected Strategy and Library.");
  const { schedule, partGroups, groups } = readLinkedStrategy(book, strategy, library);
  writeTargets(book, strategy, library, partGroups);
  const plan = strategy.values[2]!;
  const date = typeof plan[4] === "number" ? plan[4] : (Date.parse(String(plan[4])) - EXCEL_EPOCH) / DAY;
  const duration = Number(plan[8]);
  if (!Number.isInteger(date) || date < 1 || date + WEEK * duration - 1 > LAST_EXCEL_DATE)
    throw new Error("Check Strategy E3 and I3.");
  const firstDay = new Date(EXCEL_EPOCH + date * DAY).getUTCDay();
  const phases = phaseWeeks(duration, Math.max(...[...groups.values()].map((g) => g.exercises.length)));
  const firstTarget = targetsIndex(strategy);
  const headers = strategy.values.flatMap((cells, i) =>
    i > firstTarget && cells[3] === (de ? "Sätze" : "Sets") ? [i] : [],
  );
  if (headers.length !== phases.length) throw new Error("Missing phase headers.");
  const attached = new Map<number, number>();
  const circuits = new Map<number, Circuit>();
  for (const [part, names] of partGroups) {
    if (names.length) continue;
    const id = normalize(String(strategy.values[part - 1]![0]));
    const row = library.values.findIndex((r, i) => i >= 2 && normalize(String(r[19])) === id) + 1;
    const stations = library.values.flatMap((r, i) =>
      i >= 2 && normalize(String(r[25])) === id ? [i + 1] : [],
    );
    if (!row || !stations.length) throw new Error("Missing workout stations for " + id);
    circuits.set(part, { row, stations });
    const formula = strategy.formulas?.[part - 1]?.[5];
    if (!formula) continue;
    const parent = Number(/^=\$?F\$?(\d+)$/.exec(formula)?.[1]);
    if (!partGroups.get(parent)?.length) throw new Error("Check the linked weekday in F" + part);
    const parentDays = schedule.get(parent)!;
    const days = schedule.get(part)!;
    if (days.size !== parentDays.size || [...days].some((day) => !parentDays.has(day)))
      throw new Error("Recalculate linked weekdays in F" + part);
    attached.set(part, parent);
  }
  const slots: number[] = [];
  const sessions: Session[] = [];
  const blockByTargetRow = new Map<number, number>();
  let workoutSlots = 0,
    calculations = 0;
  for (const [phase, { start, end }] of phases.entries()) {
    const targets = new Map<number, Target[]>();
    for (let i = headers[phase]! + 1; i < (headers[phase + 1] ?? strategy.values.length); i++) {
      const row = i + 1,
        cells = strategy.values[i]!;
      const formulas = strategy.formulas?.[i];
      const part = Number(/^=\$A\$(\d+)$/.exec(formulas?.[0] ?? "")?.[1]);
      if (!partGroups.get(part)?.length) continue;
      const source = Number(/!\$A\$(\d+)$/.exec(formulas?.[2] ?? "")?.[1]);
      const exercise = library.values[source - 1];
      if (
        !exercise?.[11] ||
        exercise[0] !== cells[2] ||
        exercise[1] !== cells[6] ||
        ![3, 4, 5].every((n) => typeof exercise[n] === "number" && exercise[n] >= 0) ||
        !exercise[5]
      )
        throw new Error("Check exercise metadata for " + strategy.name + "!C" + row);
      const numbers = [3, 4, 5].map((col) => {
        const value = cells[col];
        if (
          typeof value !== "number" ||
          !Number.isSafeInteger(value) ||
          value < 1 ||
          (col === 3 && value > LIMITS.sets)
        )
          throw new Error(
            strategy.name + "!" + String.fromCharCode(65 + col) + row + ": enter a positive whole number.",
          );
        return value;
      });
      const list = targets.get(part) ?? [];
      slots[list.length] = Math.max(slots[list.length] ?? 0, numbers[0]!);
      list.push({ row, source, sets: numbers[0]!, start: numbers[1]!, goal: numbers[2]! });
      targets.set(part, list);
    }
    for (const [part, names] of partGroups)
      if (names.length !== (targets.get(part)?.length ?? 0))
        throw new Error("Check phase targets for A" + part);
    for (const [index, block] of [...targets.values()].entries())
      for (const target of block) blockByTargetRow.set(target.row, index);
    for (let week = start; week <= end; week++) {
      for (let offset = 0; offset < WEEK; offset++) {
        const weekday = (firstDay + WEEK - 1 + offset) % WEEK;
        for (const [part, days] of schedule) {
          if (!days.has(weekday) || attached.has(part)) continue;
          const extras = [...circuits]
            .filter(([key]) => (attached.get(key) ?? key) === part)
            .map(([, v]) => v);
          const items = targets.get(part) ?? [];
          workoutSlots = Math.max(workoutSlots, extras.length);
          calculations += items.length + extras.length;
          sessions.push({
            day: (week - 1) * WEEK + offset,
            week,
            part,
            targets: items,
            circuits: extras,
            step: week - start,
            span: end - start,
          });
          if (sessions.length > LIMITS.sessions || calculations > LIMITS.calculations)
            throw new Error("Plan exceeds session or calculation limits.");
        }
      }
    }
  }
  return {
    strategy,
    library,
    de,
    date,
    duration,
    slots,
    workoutSlots,
    sessions,
    blockByTargetRow,
    calculations,
    unit: applyStrategyUnit(book, strategy, library),
  };
}
export type DiaryPlan = ReturnType<typeof planSessions>;
