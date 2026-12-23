import { resolveWorkbookPair, type WorkbookCatalog } from "../../audit/workbook-coverage.ts";
import { workbookExerciseName } from "../display-names.ts";
import { normalize } from "../scoring/types.ts";
import { ReviewRequired, type Choice } from "./library.ts";
import type { ExerciseGroup } from "./strategy-groups.ts";

type Candidate = Choice["candidates"][number];
export function resolveStrategyExercises(
  catalog: WorkbookCatalog,
  groups: Iterable<ExerciseGroup>,
  language: "de" | "en",
  choices: Record<string, string> = {},
) {
  const index = new Map<string, Candidate[]>();
  for (const variant of catalog.variants) {
    for (const { setupId } of variant.setups) {
      const match = resolveWorkbookPair(catalog, { variantId: variant.id, setupId }, language);
      if (match.status !== "resolved") continue;
      const { row } = match;
      const title = workbookExerciseName(row, language);
      const setup = row.setupName[language] ?? row.setupName.en;
      const candidate = { id: "catalog:" + row.key, name: title + " · " + setup };
      const aliases = [
        row.name.en,
        row.name.de,
        workbookExerciseName(row, "en"),
        workbookExerciseName(row, "de"),
      ];
      if (row.key === "muscle-up-strict-overhand|straight-bar-band-assisted")
        aliases.push("Unterstützter Muscle-up", "Assisted muscle-up");
      if (row.variantId === "dip-upright") aliases.push("Barrendip");
      for (const key of new Set(aliases.filter((s): s is string => !!s).map(normalize))) {
        const list = index.get(key) ?? [];
        list.push(candidate);
        index.set(key, list);
      }
    }
  }
  const pending: Choice[] = [];
  const selected = new Map<string, string>();
  for (const group of groups) {
    for (const name of group.exercises) {
      const normalized = normalize(name);
      const candidates = index.get(normalized) ?? [];
      const key = "strategy:" + normalized;
      const label = group.location + " · " + group.name + " · " + name;
      if (!candidates.length)
        throw new Error(label + ": no exact catalogue match. Correct the exercise name.");
      const choice = choices[key];
      const result = choice
        ? candidates.find((c) => c.id === choice)
        : candidates.length === 1
          ? candidates[0]
          : undefined;
      if (!result) pending.push({ key, label, candidates });
      else {
        const previous = selected.get(result.id);
        if (previous) throw new Error(label + ": this exercise is already used in " + previous);
        selected.set(result.id, label);
      }
    }
  }
  if (pending.length) throw new ReviewRequired(pending);
  return [...selected.keys()];
}
