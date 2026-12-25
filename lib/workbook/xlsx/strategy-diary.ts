import { addCatalogSource } from "./strategy-source.ts";
import { weeklySuggestions } from "./weekly-suggestions.ts";
import { writeWeekly } from "./strategy-weekly.ts";
import vest from "../../../data/equipment/weighted-vest.json" with { type: "json" };
import belt from "../../../data/equipment/dip-belt.json" with { type: "json" };
import { assignEquipment, KG_PER_LB, type LoadEquipment } from "./strategy-equipment.ts";
import { writeSummary } from "./strategy-summary.ts";
import { column, LIMITS } from "../scoring/types.ts";
import { elements, XlsxPackage, XLSX_LIMITS } from "./package.ts";
import { styles, SCORING_TAB_COLOR } from "./scoring-layout.ts";
import { diarySheet, JOURNAL_COLOR } from "./diary-sheet.ts";
import { planSessions } from "./strategy-plan.ts";

const labels = {
  de: {
    daily: "Trainingstagebuch",
    calc: "Berechnungen",
    exercise: "Übung",
    workout: "Workout",
    rounds: "Runden",
    notes: "Notizen",
    session: "Trainingseinheit",
    load: "Last",
    effort: "Anstrengung (1–5)",
    topic: "Notizthema",
    general: "Allgemein",
    done: "Erledigt",
    choices: ["Ja", "Nein"],
    headers: [
      "Datum",
      "Woche",
      "Baustein",
      "Plan",
      "Geplante Minuten",
      "Tatsächliche Minuten",
      "Intensität (0–10)",
      "Leistung (%)",
    ],
    metrics: [
      "Woche",
      "Datum",
      "Baustein",
      "Übung / Workout",
      "ID",
      "Einheit",
      "Sätze / Runden",
      "Je Satz",
      "Soll",
      "Ist",
      "Leistung (%)",
      "Last (kg)",
      "Intensität",
      "Zeit (s)",
      "Vorgabe",
    ],
    section: "Übungsberechnung",
    result: "Auswertung",
    duration: "Zeit und Vorgaben",
  },
  en: {
    daily: "Daily",
    calc: "Calculations",
    exercise: "Exercise",
    workout: "Workout",
    rounds: "Rounds",
    notes: "Notes",
    session: "Session",
    load: "Load",
    effort: "Effort (1–5)",
    topic: "Notes topic",
    general: "General",
    done: "Done",
    choices: ["Yes", "No"],
    headers: [
      "Date",
      "Week",
      "Block",
      "Plan",
      "Planned minutes",
      "Actual minutes",
      "Intensity (0–10)",
      "Performance (%)",
    ],
    metrics: [
      "Week",
      "Date",
      "Block",
      "Exercise / workout",
      "ID",
      "Unit",
      "Sets / rounds",
      "Per set",
      "Target",
      "Result",
      "Performance (%)",
      "Load (kg)",
      "Intensity",
      "Time (s)",
      "Prescription",
    ],
    section: "Exercise calculations",
    result: "Results",
    duration: "Time and targets",
  },
};
const INLINE_LIST_LIMIT = 255;
const LIST_SPECIAL_CHARACTERS = /[,;"\r\n]/;
const EFFORT_RATINGS = ["1", "2", "3", "4", "5"];

const DAY_HEIGHT = 18;
const MAX_ROW_HEIGHT = 409;
const MAX_WORKOUT_WIDTH = 48;
const formatRef = (sheet: string) => "'" + sheet + "'!";
const round = (n: number) => Math.round(n * 10) / 10;

export function generateDiary(bytes: Uint8Array, choices: Record<string, string> = {}) {
  return createDiary(bytes, choices, [vest, belt]);
}

export function createDiary(bytes: Uint8Array, choices: Record<string, string>, devices: LoadEquipment[]) {
  const book = new XlsxPackage(bytes);
  return renderDiary(book, planSessions(book), choices, devices);
}

export function renderDiary(
  book: XlsxPackage,
  plan: ReturnType<typeof planSessions>,
  choices: Record<string, string>,
  devices: LoadEquipment[],
) {
  const weeks = weeklySuggestions(plan.duration);
  const { strategy, library, sessions, de, slots, workoutSlots } = plan;
  addCatalogSource(book, library, de);
  const text = labels[de ? "de" : "en"];
  const S = formatRef(strategy.name),
    L = formatRef(library.name);
  const C = formatRef(text.calc),
    D = formatRef(text.daily);
  const base = styles(book, true);
  const colors = base.calculations!;
  for (const cell of elements(strategy.doc, "c")) {
    const ref = /^[A-H](\d+)$/.exec(cell.getAttribute("r") ?? "");
    if (!ref) continue;
    const block = plan.blockByTargetRow.get(Number(ref[1]));
    if (block !== undefined) cell.setAttribute("s", String(block % 2 ? colors.odd.body : colors.even.body));
  }
  const equipment = assignEquipment(book, plan, choices, devices);
  const header = base.header, band = colors.section;
  const widths = [15, 9, 13, 58, 14, 14, 14, 14];
  const starts = slots.map((sets) => {
    const start = widths.length;
    widths.push(...Array<number>(sets).fill(7), 12);
    return start;
  });
  const workoutStart = widths.length;
  const workoutIds = Array.from({ length: workoutSlots }, () => new Set<string>());
  for (const session of sessions) {
    session.circuits.forEach(({ row }, i) => workoutIds[i]!.add(String(library.values[row - 1]![19])));
  }
  const workoutHeaders = workoutIds.map(ids => text.workout + " " + [...ids].join(" / "));
  widths.push(...workoutHeaders.map(title => Math.min(MAX_WORKOUT_WIDTH, Math.max(12, title.length + 2))), 12, 18, 32, 40);
  const topics = sessions.map(session => {
    const names = new Set([text.general]);
    for (const target of session.targets) names.add(String(library.values[target.source - 1]![0]));
    for (const circuit of session.circuits) {
      names.add(String(library.values[circuit.row - 1]![20]));
      for (const station of circuit.stations) names.add(String(library.values[station - 1]![27]));
    }
    const values = [...names];
    const inline = values.join(",").length <= INLINE_LIST_LIMIT &&
      values.every(name => !LIST_SPECIAL_CHARACTERS.test(name));
    return { values, helperCount: inline ? 0 : values.length };
  });
  const topicWidth = Math.max(0, ...topics.map(topic => topic.helperCount));
  if (
    widths.length + topicWidth > LIMITS.columns ||
    topics.reduce((sum, topic) => sum + topic.helperCount, 0) + widths.length * sessions.length + 15 * plan.calculations > XLSX_LIMITS.cells - 5000
  )
    throw new Error("Too many set columns or sessions. Reduce the plan size.");
  const daily = diarySheet(book, text.daily, widths, 3, JOURNAL_COLOR);
  const calc = diarySheet(
    book,
    text.calc,
    [9, 15, 12, 36, 55, 12, 12, 12, 11, 11, 14, 12, 13, 12, 48],
    3,
    SCORING_TAB_COLOR,
  );
  const banner = daily.row(1, 23),
    columns = daily.row(2, 34);
  banner(0, text.session, band);
  daily.merge(0, 7);
  text.headers.forEach((v, i) => columns(i, v, header));
  slots.forEach((n, i) => {
    const start = starts[i]!;
    banner(start, text.exercise + " " + column(i), band);
    daily.merge(start, start + n);
    for (let j = 0; j < n; j++) columns(start + j, j + 1, header);
    columns(start + n, text.load + " (" + plan.unit + ")", header);
  });
  for (let i = 0; i < workoutSlots; i++) {
    banner(workoutStart + i, workoutHeaders[i]!, band);
    columns(workoutStart + i, text.rounds, header);
  }
  const end = workoutStart + workoutSlots;
  banner(end, text.result, band);
  daily.merge(end, end + 3);
  [text.done, text.effort, text.topic, text.notes].forEach((v, i) => columns(end + i, v, header));
  daily.choices(end, sessions.length + 2, text.choices);
  daily.choices(end + 1, sessions.length + 2, EFFORT_RATINGS, 3, true);
  daily.hideAfterLastColumn(topicWidth);
  const groups = calc.row(1, 23),
    metrics = calc.row(2, 34);
  groups(0, text.section, colors.section);
  calc.merge(0, 8);
  groups(9, text.result, colors.section);
  calc.merge(9, 12);
  groups(13, text.duration, colors.section);
  calc.merge(13, 14);
  text.metrics.forEach((v, i) => metrics(i, v, base.header));
  const rest = Number(strategy.values[2]![6]),
    change = Number(strategy.values[2]![7]);
  const dateRef = typeof strategy.values[2]![4] === "number" ? S + "$E$3" : "DATEVALUE(" + S + "$E$3)";
  let next = 3;
  for (const [index, session] of sessions.entries()) {
    const n = index + 3,
      first = next,
      date = plan.date + session.day;
    const status = D + column(end) + n;
    const confirmed = `OR(${status}="${text.choices[0]}",${status}="x",${status}=1,${status}=TRUE())`;
    const amounts: number[] = [];
    const block = strategy.values[session.part - 1]![0]!;
    const stripe = index % 2 ? colors.odd : colors.even;
    const body = stripe.body;
    const lines: string[] = [],
      refs: string[] = [];
    let seconds = 0,
      total = 0,
      sets = 0;
    function begin() {
      const write = calc.row(next, 32);
      write(0, session.week, body, D + "B" + n);
      write(1, date, stripe.date, D + "A" + n);
      write(2, block, body, D + "C" + n);
      refs.push(C + "O" + next);
      return write;
    }
    for (const [i, t] of session.targets.entries()) {
      const r = next,
        e = library.values[t.source - 1]!,
        start = starts[i]!,
        max = slots[i]!;
      const w = begin();
      const amount = session.span
        ? Math.round(t.start + ((t.goal - t.start) * session.step) / session.span)
        : t.start;
      amounts.push(amount);
      const a = S + "E" + t.row,
        b = S + "F" + t.row;
      const goal = session.span
        ? "ROUND(" + a + "+(" + b + "-" + a + ")*" + session.step + "/" + session.span + ",0)"
        : a;
      const values = D + column(start) + n + ":" + column(start + t.sets - 1) + n;
      const load = D + column(start + max) + n;
      const kg = t.weight * (plan.unit === "lb" ? KG_PER_LB : 1);
      const intensity = Math.min(10, Number(e[3]) * (1 + kg * Number(e[4]))),
        factor = L + "E" + t.source;
      const time = t.sets * amount * Number(e[5]) + (t.sets - 1) * rest;
      total += intensity * t.sets;
      sets += t.sets;
      seconds += time;
      w(3, e[0]!, body, S + "C" + t.row);
      w(4, e[11]!, body, L + "L" + t.source);
      w(5, e[1]!, body, S + "G" + t.row);
      w(6, t.sets, body, S + "D" + t.row);
      w(7, amount, body, goal);
      w(8, t.sets * amount, body, "G" + r + "*H" + r);
      w(9, null, body, `IF(AND(${confirmed},COUNT(${values})=G${r}),SUM(${values}),"")`);
      w(10, null, body, `IF(AND(ISNUMBER(J${r}),I${r}>0),ROUND(J${r}/I${r}*100,1),"")`);
      w(11, kg, body, load + (plan.unit === "lb" ? "*" + KG_PER_LB : ""));
      w(12, intensity, body, `MIN(10,${L}D${t.source}*IF(L${r}<0,1/(1-L${r}*${factor}),1+L${r}*${factor}))`);
      w(13, time, body, `I${r}*${L}F${t.source}+(G${r}-1)*${S}$G$3`);
      const prefix = column(i) + ") ";
      const device = equipment.get(t.row);
      const suffix = device ? " · " + device + " +" + t.weight + " " + plan.unit : "";
      const deviceFormula = device ? `&" · "&${S}I${t.row}&" +"&${S}H${t.row}&" ${plan.unit}"` : "";
      const line = prefix + e[0] + " · " + t.sets + " × " + amount + " " + e[1] + suffix;
      weeks.exercise(session.week, {
        part: session.part, group: String(e[9]), stage: Number(e[10]), difficulty: Number(e[3]),
        sets: t.sets, amount, weight: t.weight, prescription: line.slice(prefix.length),
      });
      lines.push(line);
      w(14, line, body, `"${prefix}"&D${r}&" · "&G${r}&" × "&H${r}&" "&F${r}` + deviceFormula);
      next++;
    }
    for (const [i, c] of session.circuits.entries()) {
      const r = next,
        w = begin(),
        e = library.values[c.row - 1]!;
      const rounds = Number(e[21]),
        intervals = rounds * c.stations.length;
      const time = intervals * Number(e[22]) + (intervals - 1) * Number(e[23]);
      const value = D + column(workoutStart + i) + n;
      seconds += time;
      w(3, e[20]!, body, L + "U" + c.row);
      w(4, e[19]!, body, L + "T" + c.row);
      w(5, text.rounds, body);
      w(6, rounds, body, L + "V" + c.row);
      w(7, 1, body);
      w(8, rounds, body, "G" + r);
      w(9, null, body, `IF(AND(${confirmed},ISNUMBER(${value})),${value},"")`);
      w(10, null, body, `IF(ISNUMBER(J${r}),ROUND(J${r}/I${r}*100,1),"")`);
      w(11, null, colors.unused);
      w(12, null, colors.unused);
      const work = L + "W" + c.row,
        pause = L + "X" + c.row;
      w(13, time, body, `G${r}*${c.stations.length}*(${work}+${pause})-${pause}`);
      const line = e[20] + " · " + rounds + " " + text.rounds + " · " + e[22] + " s / " + e[23] + " s";
      lines.push(line);
      w(14, line, body, `D${r}&" · "&G${r}&" "&F${r}&" · "&${work}&" s / "&${pause}&" s"`);
      next++;
    }
    const last = next - 1,
      span = (col: string, to = last) => C + col + first + ":" + col + to;
    const input = stripe.input;
    const write = daily.row(n, Math.min(MAX_ROW_HEIGHT, DAY_HEIGHT * (lines.length + 1)));
    write(0, date, stripe.date, dateRef + "+" + session.day);
    write(1, session.week, body);
    write(2, block, body, S + "A" + session.part);
    write(3, lines.join("\n"), body, refs.join("&CHAR(10)&"));
    const minutes = Math.ceil((seconds + (last - first) * change) / 60);
    write(
      4,
      minutes,
      body,
      `ROUNDUP((SUM(${span("N")})+${last - first}*${S}$H$3)/60,0)`,
    );
    weeks.session(session.week, minutes);
    write(5, minutes, input, "E" + n);
    const ordinary = first + session.targets.length - 1;
    if (sets)
      write(
        6,
        round(total / sets),
        body,
        `ROUND(SUMPRODUCT(${span("G", ordinary)},${span("M", ordinary)})/SUM(${span("G", ordinary)}),1)`,
      );
    else write(6, null, colors.unused);
    write(7, null, body, `IF(COUNT(${span("K")}),MEDIAN(${span("K")}),"")`);
    slots.forEach((capacity, i) => {
      const start = starts[i]!;
      const count = session.targets[i]?.sets ?? 0;
      for (let j = 0; j < capacity; j++) {
        if (j < count) write(start + j, amounts[i]!, input, C + "H" + (first + i));
        else write(start + j, null, colors.unused);
      }
      write(start + capacity, session.targets[i]?.weight ?? null, count ? input : colors.unused);
    });
    for (let i = 0; i < workoutSlots; i++) {
      const circuit = session.circuits[i];
      if (circuit) write(workoutStart + i, Number(library.values[circuit.row - 1]![21]), input, C + "G" + (ordinary + 1 + i));
      else write(workoutStart + i, null, colors.unused);
    }
    write(end, null, input);
    write(end + 1, null, input);
    write(end + 2, text.general, input);
    write(end + 3, null, input);
    const { values: names, helperCount } = topics[index]!;
    if (!helperCount) {
      daily.choices(end + 2, n, names, n, true);
      continue;
    }
    names.forEach((name, i) => write(widths.length + i, name, body));
    const from = column(widths.length), to = column(widths.length + names.length - 1);
    daily.choices(end + 2, n, `$${from}$${n}:$${to}$${n}`, n, true);
  }
  writeWeekly(book, strategy, plan.groups, weeks.summaries(D, sessions.length + 2));
  writeSummary(book, strategy, base, D, sessions.length, end, text.choices[0]!);
  daily.save();
  calc.save();
  return {
    bytes: book.save(),
    weeks: plan.duration,
    sessions: sessions.length,
    calculations: plan.calculations,
  };
}
