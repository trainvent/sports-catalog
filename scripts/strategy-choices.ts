import { createInterface } from "node:readline";
import type { WorkbookCatalog } from "../lib/audit/workbook-coverage.ts";
import { ReviewRequired } from "../lib/workbook/xlsx/library.ts";
import { completeStrategy, type StrategyStep } from "../lib/workbook/xlsx/strategy.ts";

const prompts = {
  de: {
    display: "Anzeigenamen wählen",
    select: "Variante wählen",
    cancel: "Abbrechen",
    stopped: "Auswahl abgebrochen.",
  },
  en: {
    display: "Choose display name",
    select: "Choose a setup",
    cancel: "Cancel",
    stopped: "Selection cancelled.",
  },
};

export async function guidedStrategy(
  bytes: Uint8Array,
  catalog: WorkbookCatalog,
  choices: Record<string, string> = {},
  step: StrategyStep = "both",
) {
  return guidedChoices(answers => completeStrategy(bytes, catalog, answers, step), choices);
}

export async function guidedChoices<T>(
  run: (answers: Record<string, string>) => T,
  choices: Record<string, string>,
) {
  const answers = { ...choices };
  let input: ReturnType<typeof createInterface> | undefined;
  let lines: AsyncIterator<string> | undefined;
  try {
    while (true) {
      try {
        return run(answers);
      } catch (error) {
        if (!(error instanceof ReviewRequired)) throw error;
        input ??= createInterface({ input: process.stdin, output: process.stderr });
        lines ??= input[Symbol.asyncIterator]();
        for (const { key, label, candidates } of error.choices) {
          const messages = /^(Strategie|Übungsbibliothek)!/.test(label) ? prompts.de : prompts.en;
          console.error("\n" + label);
          candidates.forEach(({ name }, i) => console.error("  " + (i + 1) + ". " + name));
          while (true) {
            process.stderr.write(
              (key.startsWith("display:") ? messages.display : messages.select) +
                " [1–" +
                candidates.length +
                ", 0 = " +
                messages.cancel +
                "] ",
            );
            const answer = await lines.next();
            if (answer.done || answer.value.trim() === "0") throw new Error(messages.stopped);
            const index = Number(answer.value);
            if (!Number.isInteger(index) || index < 1 || index > candidates.length) continue;
            answers[key] = candidates[index - 1]!.id;
            break;
          }
        }
      }
    }
  } finally {
    input?.close();
  }
}
