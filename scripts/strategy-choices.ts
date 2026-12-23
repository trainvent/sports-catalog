import { createInterface } from "node:readline";
import type { WorkbookCatalog } from "../lib/audit/workbook-coverage.ts";
import { ReviewRequired } from "../lib/workbook/xlsx/library.ts";
import { completeStrategy } from "../lib/workbook/xlsx/strategy.ts";

const prompts = {
  de: { select: "Variante wählen", cancel: "Abbrechen", stopped: "Auswahl abgebrochen." },
  en: { select: "Choose a setup", cancel: "Cancel", stopped: "Selection cancelled." },
};

export async function guidedStrategy(
  bytes: Uint8Array,
  catalog: WorkbookCatalog,
  choices: Record<string, string> = {},
) {
  try {
    return completeStrategy(bytes, catalog, choices);
  } catch (error) {
    if (!(error instanceof ReviewRequired)) throw error;
    const input = createInterface({ input: process.stdin, output: process.stderr });
    const lines = input[Symbol.asyncIterator]();
    const answers = { ...choices };
    try {
      for (const { key, label, candidates } of error.choices) {
        const messages = label.startsWith("Strategie!") ? prompts.de : prompts.en;
        console.error("\n" + label);
        candidates.forEach(({ name }, i) => console.error("  " + (i + 1) + ". " + name));
        while (true) {
          process.stderr.write(
            messages.select + " [1–" + candidates.length + ", 0 = " + messages.cancel + "] ",
          );
          const answer = await lines.next();
          if (answer.done || answer.value.trim() === "0") throw new Error(messages.stopped);
          const index = Number(answer.value);
          if (!Number.isInteger(index) || index < 1 || index > candidates.length) continue;
          answers[key] = candidates[index - 1]!.id;
          break;
        }
      }
    } finally {
      input.close();
    }
    return completeStrategy(bytes, catalog, answers);
  }
}
