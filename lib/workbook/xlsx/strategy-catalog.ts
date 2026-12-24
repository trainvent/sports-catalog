import { resolveWorkbookPair, type WorkbookCatalog } from "../../audit/workbook-coverage.ts";
import { workbookExerciseName } from "../display-names.ts";
import { normalize } from "../scoring/types.ts";
import { ReviewRequired, type Choice } from "./library.ts";

type Candidate = Choice["candidates"][number];
export function resolveStrategyExercises(
  catalog: WorkbookCatalog,
  entries: { row: number; location: string; group: string; name: string }[],
  language: "de" | "en",
  choices: Record<string, string> = {},
) {
  const titles = new Map<string, string>();
  const index = new Map<string, Candidate[]>();
  for (const variant of catalog.variants) {
    for (const { setupId } of variant.setups) {
      const match = resolveWorkbookPair(catalog, { variantId: variant.id, setupId }, language);
      if (match.status !== "resolved") continue;
      const { row } = match;
      const title = workbookExerciseName(row, language);
      const setup = row.setupName[language] ?? row.setupName.en;
      const candidate = { id: "catalog:" + row.key, name: title + " · " + setup };
      titles.set(candidate.id, title);
      // Keep the imported partner-assisted setup addressable by ID only.
      if (row.key === "glute-ham-raise-natural|source-body-only") continue;
      const aliases = [
        ...(row.key === "glute-ham-raise-natural|ground-level-bar-band-assisted" ? [] : [row.name.en, row.name.de]),
        workbookExerciseName(row, "en"),
        workbookExerciseName(row, "de"),
      ];
      if (row.key === "muscle-up-strict-overhand|straight-bar-band-assisted")
        aliases.push("Unterstützter Muscle-up", "Assisted muscle-up");
      if (row.key === "glute-ham-raise-natural|ground-level-bar") {
        const family = catalog.exercises.find(exercise => exercise.id === row.exerciseId);
        aliases.push(...(family?.aliases?.en ?? []), row.exerciseId);
      }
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
  const resolved = [];
  const names: Choice[] = [];
  for (const { row, location, group, name } of entries) {
    const normalized = normalize(name);
    const candidates = index.get(normalized) ?? [];
    const key = "strategy:" + normalized;
    const label = location + " · " + group + " · " + name;
    if (!candidates.length)
      throw new Error(
        label + ": no exact catalogue match. Correct the name or use --step library, " +
        "fill B–I and enter a unique ID like local:my_exercise in L, then run --step catalog.",
      );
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
      const title = titles.get(result.id)!;
      const nameKey = "display:" + result.id;
      const display = choices[nameKey];
      if (name !== title && display !== "own" && display !== "catalog") {
        names.push({
          key: nameKey,
          label,
          candidates: [
            { id: "own", name: (language === "de" ? "Eigener Name · " : "Your name · ") + name },
            { id: "catalog", name: (language === "de" ? "Katalog · " : "Catalogue · ") + title },
          ],
        });
      }
      resolved.push({ row, id: result.id, name: display === "catalog" ? title : name });
    }
  }
  if (pending.length) throw new ReviewRequired(pending);
  if (names.length) {
    const review = new ReviewRequired(names);
    review.message = "Choose your own name or the catalogue name for each exercise.";
    throw review;
  }
  return resolved;
}
