import { readFile, stat, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { SITE_ORIGIN } from "../lib/config.ts";
import { readWorkbookCatalog } from "../lib/workbook/online.ts";
import { completeStrategy } from "../lib/workbook/xlsx/strategy.ts";
import { createDiary } from "../lib/workbook/xlsx/strategy-diary.ts";
import { XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";
import { ReviewRequired } from "../lib/workbook/xlsx/library.ts";
import { guidedChoices } from "./strategy-choices.ts";

const commands = new Map([
  ["phase-1", "phase-1"],
  ["step-1", "phase-1"],
  ["library", "phase-1"],
  ["phase-2", "phase-2"],
  ["step-2", "phase-2"],
  ["daily", "phase-2"],
  ["diary", "phase-2"],
  ["check", "check"],
]);
const help = `Sports Plan · Node.js 24+
  sports-plan check
  sports-plan phase-1 Strategy.xlsx Targets.xlsx    (aliases: step-1, library)
  sports-plan phase-2 Targets.xlsx Training.xlsx    (aliases: step-2, daily, diary)
  Options: --json (no prompts), --choices answers.json

Fetches the current catalog from ${SITE_ORIGIN} into memory.
Only the new XLSX file is written. Your workbook stays on this device.`;
const messages = {
  fetchFailed: "Catalog unavailable. Check your connection and try again.",
  invalidSnapshot: "Catalog verification failed. Try again after the release is complete.",
  invalidChoices: "Expected a JSON object mapping choice keys to IDs.",
  size: "Workbook exceeds package limits.",
};
const timeoutMs = 30_000;

async function main() {
  const { values, positionals: [command, input, output, extra] } = parseArgs({
    options: { help: { type: "boolean", short: "h" }, json: { type: "boolean" }, choices: { type: "string" } },
    allowPositionals: true,
  });
  if (values.help || !command) return console.log(help);
  const step = commands.get(command);
  if (!step) throw new Error(help);
  const check = step === "check";
  if (check ? input !== undefined || values.choices !== undefined :
      !input || !output || extra !== undefined ||
      ![input, output].every(path => /\.xlsx$/i.test(path))) throw new Error(help);
  if (!check && (await stat(input!)).size > XLSX_LIMITS.compressed) throw new Error(messages.size);
  const choices = values.choices ? JSON.parse(await readFile(values.choices, "utf8")) : {};
  if (!choices || typeof choices !== "object" || Array.isArray(choices) ||
      Object.values(choices).some(v => typeof v !== "string")) throw new Error(messages.invalidChoices);
  const {catalog} = await readWorkbookCatalog(async path => {
    try {
      return await fetch(new URL(path, SITE_ORIGIN), {
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (cause) {
      throw new Error(messages.fetchFailed, { cause });
    }
  }, messages, undefined, false);
  const release = catalog.release;
  if (check) {
    const movementPatterns = catalog.exercises.filter(item => item.movement?.primary).length;
    console.log(JSON.stringify({release, exercises: catalog.exercises.length, movementPatterns}));
    if (!movementPatterns) process.exitCode = 1;
    return;
  }
  const bytes = await readFile(input!);
  const run = (answers: Record<string, string>) => step === "phase-1"
    ? completeStrategy(bytes, catalog, answers)
    : createDiary(bytes, answers, catalog.equipment?.filter(e => e.status === "active") ?? []);
  const result = values.json || !process.stdin.isTTY ? run(choices) : await guidedChoices(run, choices);
  await writeFile(output!, result.bytes, {flag: "wx", mode: 0o600});
  const details = "strategy" in result ? {unmatched: result.strategy.unmatched ?? []} : {sessions: result.sessions};
  console.log(JSON.stringify({release, output, ...details}));
}

main().catch(error => {
  const review = error instanceof ReviewRequired;
  if (review) console.log(JSON.stringify({choices: error.choices}));
  else console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = review ? 2 : 1;
});
