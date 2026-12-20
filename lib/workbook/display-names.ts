import type { Locale } from "../config.ts";
import type { ResolvedWorkbookExercise } from "../audit/workbook-coverage.ts";
import { workbookText } from "./localization.ts";
import { pairDisplayName } from '../model/display-names.ts';

const BAR_MUSCLE_UP = "catalog:muscle-up-strict-overhand|straight-bar";
const ASSISTED_BAR_MUSCLE_UP =
  "catalog:muscle-up-strict-overhand|straight-bar-band-assisted";
const NAMES: Record<string, { en: string; de: string }> = {
  [BAR_MUSCLE_UP]: { en: "Bar muscle-up", de: "Muscle-up an der Stange" },
  [ASSISTED_BAR_MUSCLE_UP]: {
    en: "Bar muscle-up assisted",
    de: "Muscle-up an der Stange (unterstützt)",
  },
};
const UNASSISTED_LABELS = new Set(
  Object.values(NAMES[BAR_MUSCLE_UP]!).map((value) => value.toLowerCase()),
);

export function workbookExerciseName(
  source: ResolvedWorkbookExercise,
  language: Locale,
): string {
  return workbookText(NAMES[`catalog:${source.key}`] ?? pairDisplayName(source.key, source.name), language);
}

/** Old example exports shared the unqualified label across both setups. */
export function workbookAliases(id: string, names: string[]): string[] {
  return [...new Set(names)].filter(
    (name) =>
      id !== ASSISTED_BAR_MUSCLE_UP ||
      !UNASSISTED_LABELS.has(name.trim().replace(/\s+/g, " ").toLowerCase()),
  );
}
