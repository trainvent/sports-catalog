import { normalize } from "../scoring/types.ts";
import { elements, type Sheet } from "./package.ts";

export interface ExerciseGroup {
  name: string;
  exercises: string[];
  location: string;
}

export function readGroups(text: string, location: string): ExerciseGroup[] {
  if (!text.trim()) return [];
  return text
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .map((block) => {
      const [heading, ...exercises] = block.split(/\r?\n/).map((line) => line.trim());
      const name = heading?.match(/^([^,:]+):$/)?.[1]?.trim();
      if (!name || !exercises.length || exercises.some((entry) => !entry || entry.endsWith(":")))
        throw new Error(
          location +
            ": use a group name ending in a colon, one exercise per line and a blank line between groups.",
        );
      if (new Set(exercises.map(normalize)).size !== exercises.length)
        throw new Error(location + ": duplicate exercise in " + name);
      return { name, exercises, location };
    });
}

export function splitNames(input: string, location: string) {
  const values = input.split(/[,\n]/).map((name) => name.trim());
  if (values.some((name) => !name) || new Set(values.map(normalize)).size !== values.length)
    throw new Error(location + ": supply a list of distinct names.");
  return values;
}

const weekdays = new Map<string, number>();
[
  ["Monday", "Mon", "Montag", "Mo"],
  ["Tuesday", "Tue", "Dienstag", "Di"],
  ["Wednesday", "Wed", "Mittwoch", "Mi"],
  ["Thursday", "Thu", "Donnerstag", "Do"],
  ["Friday", "Fri", "Freitag", "Fr"],
  ["Saturday", "Sat", "Samstag", "Sa"],
  ["Sunday", "Sun", "Sonntag", "So"],
].forEach((aliases, index) => aliases.forEach((name) => weekdays.set(normalize(name), index)));

export function readStrategy(sheet: Sheet, circuits: ReadonlyMap<string, string>) {
  const de = sheet.name === "Strategie";
  const where = (cell: string) => sheet.name + "!" + cell;
  const text = (row: number, col: number) => String(sheet.values[row - 1]?.[col] ?? "").trim();
  const groupHeader = de ? "Übungsgruppen" : "Exercise groups";
  const partHeader = sheet.values.findIndex((row) => row[0] === (de ? "Baustein-ID" : "part_id")) + 1;
  if (
    text(6, 6) !== groupHeader ||
    !partHeader ||
    text(partHeader, 3) !== groupHeader ||
    text(partHeader, 4) !== (de ? "Ziel-IDs" : "goal_ids") ||
    text(partHeader, 5) !== (de ? "Wochentage" : "Weekdays")
  )
    throw new Error("Use the Strategy starter template with Exercise groups in Goals and Parts.");
  const issues: string[] = [];
  for (const col of [1, 2, 3, 4, 6, 7]) {
    if (!text(3, col)) issues.push(where(String.fromCharCode(65 + col) + "3") + ": missing plan value.");
  }
  for (const col of [6, 7]) {
    if (!text(3, col)) continue;
    const value = Number(text(3, col));
    if (!Number.isFinite(value) || value < 0)
      issues.push(where(col === 6 ? "G3" : "H3") + ": invalid duration.");
  }
  const start = text(3, 4);
  if (
    start && !(Number(start) > 0 && Number(start) < 2958466) &&
    !(
      /^\d{4}-\d\d-\d\d$/.test(start) &&
      Number.isFinite(Date.parse(start)) &&
      new Date(start).toISOString().startsWith(start)
    )
  )
    issues.push(where("E3") + ": invalid start date.");
  const goals = new Set<string>(),
    parts = new Set<string>();
  const groups = new Map<string, ExerciseGroup>();
  const links: { row: number; col: number; names: string[]; location: string }[] = [];
  function namesAt(row: number, col: number) {
    try {
      return splitNames(text(row, col), where(String.fromCharCode(65 + col) + row));
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      issues.push(error.message);
      return [];
    }
  }
  function register(row: number, ids: Set<string>) {
    const key = normalize(text(row, 0));
    if (!key || ids.has(key)) issues.push(where("A" + row) + ": missing or duplicate ID.");
    if (!text(row, 1)) issues.push(where("B" + row) + ": missing name.");
    ids.add(key);
  }
  for (let row = 7; row < partHeader - 2; row++) {
    if (!sheet.values[row - 1]?.slice(0, 7).some(Boolean)) continue;
    register(row, goals);
    const location = where("G" + row);
    if (sheet.formulas?.[row - 1]?.[6])
      throw new Error(location + ": unexpected formula in the initial draft.");
    const definitions = readGroups(text(row, 6), location);
    const names: string[] = [];
    for (const group of definitions) {
      const key = normalize(group.name);
      const previous = groups.get(key);
      if (
        names.includes(key) ||
        (previous && JSON.stringify(previous.exercises) !== JSON.stringify(group.exercises))
      )
        throw new Error(location + ": duplicate or conflicting definition of " + group.name);
      if (!previous) groups.set(key, group);
      names.push(key);
    }
    if (names.length) links.push({ row, col: 6, names, location });
  }
  const schedule = new Map<number, Set<number>>();
  const partGroups = new Map<number, string[]>();
  const merged = new Set(
    elements(sheet.doc, "mergeCell").map((node) => node.getAttribute("ref")?.split(":")[0]),
  );
  for (let row = partHeader + 1; row <= sheet.values.length; row++) {
    if (merged.has("A" + row)) break;
    if (!sheet.values[row - 1]?.slice(0, 6).some(Boolean)) continue;
    register(row, parts);
    const location = where("D" + row);
    if (sheet.formulas?.[row - 1]?.[3])
      throw new Error(location + ": unexpected formula in the initial draft.");
    const fixed = circuits.get(normalize(text(row, 0)));
    if (fixed && (text(row, 1) !== fixed || text(row, 3)))
      throw new Error(location + ": fixed workouts use the workout name and no progression groups.");
    const names = fixed ? [] : namesAt(row, 3).map(normalize);
    for (const name of names) if (!groups.has(name)) issues.push(location + ": unknown group " + name);
    for (const id of namesAt(row, 4))
      if (!goals.has(normalize(id))) issues.push(where("E" + row) + ": unknown goal " + id);
    const days = new Set<number>();
    for (const day of namesAt(row, 5)) {
      const index = weekdays.get(normalize(day));
      if (index === undefined || days.has(index))
        issues.push(where("F" + row) + ": unknown or repeated weekday " + day);
      else days.add(index);
    }
    schedule.set(row, days);
    partGroups.set(row, names);
    if (!fixed) links.push({ row, col: 3, names, location });
  }
  if (issues.length) throw new Error(issues.join("\n"));
  for (const id of circuits.keys())
    if (!parts.has(id)) throw new Error("Missing matching part for circuit " + id + ".");
  if (!goals.size || !parts.size || !groups.size)
    throw new Error("Fill in Goals, Exercise groups and Parts before completion.");
  return { groups, links, partGroups, schedule };
}
