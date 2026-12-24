import { parseArgs } from "node:util";
import { readFile, writeFile, stat, rm } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { createHash } from "node:crypto";
import { guidedStrategy } from "./strategy-choices.ts";
import { completeStrategy } from "../lib/workbook/xlsx/strategy.ts";
import { ReviewRequired } from "../lib/workbook/xlsx/library.ts";
import { completeWorkbook } from "../lib/workbook/complete.ts";
import { XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";
const USAGE =
  "node scripts/complete-workbook.ts --workbook input.xlsx --output output.xlsx [--catalog catalog.json] [--strategy-only [--step library|catalog|both] [--interactive]] [--mappings workbook-mappings.json] [--request request.json] [--choices choices.json] [--bindings bindings.json]";
async function main() {
  const { values } = parseArgs({
    options: {
      "strategy-only": { type: "boolean" },
      step: { type: "string" },
      interactive: { type: "boolean" },
      workbook: { type: "string" },
      output: { type: "string" },
      catalog: { type: "string" },
      mappings: { type: "string" },
      request: { type: "string" },
      choices: { type: "string" },
      bindings: { type: "string" },
    },
  });
  const step = values.step ?? "both";
  if (
    (values.step !== undefined && !values["strategy-only"]) ||
    (step !== "both" && step !== "library" && step !== "catalog") ||
    !values.workbook ||
    !values.output ||
    (step !== "library" && !values.catalog)
  )
    throw new Error(USAGE);
  const input = resolve(values.workbook),
    output = resolve(values.output);
  if (
    input === output ||
    extname(input).toLowerCase() !== ".xlsx" ||
    extname(output).toLowerCase() !== ".xlsx"
  )
    throw new Error("Use an XLSX input and a separate new XLSX output.");
  try {
    await stat(output);
    throw new Error("Output already exists.");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  if ((await stat(input)).size > XLSX_LIMITS.compressed) throw new Error("Workbook exceeds package limits.");
  const json = async (path: string | undefined) => {
    if (!path) return undefined;
    if ((await stat(path)).size > 25 * 1024 * 1024) throw new Error("JSON file is too large.");
    return JSON.parse(await readFile(path, "utf8"));
  };
  const bytes = new Uint8Array(await readFile(input)),
    catalog = step === "library" ? undefined : await json(values.catalog),
    mappings = await json(values.mappings);
  if (values["strategy-only"] && (values.request || values.bindings || values.mappings))
    throw new Error("Strategy completion uses only --workbook, --output, --catalog and optional --choices.");
  if (values.interactive && !values["strategy-only"]) throw new Error(USAGE);
  const strategy = values.interactive ? guidedStrategy : completeStrategy;
  const result = values["strategy-only"]
    ? await strategy(bytes, catalog, await json(values.choices), step)
    : completeWorkbook({
        bytes,
        catalog,
        mapping: mappings?.mapping,
        request: await json(values.request),
        choices: await json(values.choices),
        bindings: await json(values.bindings),
      });
  if (!result.ok) {
    console.log(JSON.stringify(result));
    process.exitCode = 2;
    return;
  }
  const reportPath = output.replace(/\.xlsx$/i, ".completion.json");
  let created = false;
  try {
    await writeFile(output, result.bytes, { flag: "wx", mode: 0o600 });
    created = true;
    await writeFile(
      reportPath,
      JSON.stringify(
        {
          library: result.library,
          ...("strategy" in result ? { strategy: result.strategy } : { scoring: result.scoring }),
          inputSha256: createHash("sha256").update(bytes).digest("hex"),
        },
        null,
        2,
      ) + "\n",
      { flag: "wx", mode: 0o600 },
    );
  } catch (e) {
    if (created) await rm(output);
    throw e;
  }
  if (values.interactive && "strategy" in result && result.strategy.unmatched) {
    const open = result.strategy.unmatched;
    console.error(open[0]?.location.startsWith("Übungsbibliothek!")
      ? "Kein Katalogtreffer. Ergänze vor der Planung B bis I und eine eigene ID in L (z. B. local:meine_uebung)."
      : "No catalogue match. Before planning, fill B through I and a local ID in L (e.g. local:my_exercise).");
    for (const { location, name } of open) console.error(location + " · " + name);
  }
  console.log(
    JSON.stringify({
      ok: true,
      output,
      library: result.library,
      ...("strategy" in result
        ? { strategy: result.strategy }
        : {
            sessions: result.scoring.sessions,
            calculations: result.scoring.calculations,
            warnings: result.scoring.warnings,
          }),
    }),
  );
}
main().catch((e) => {
  console.log(
    JSON.stringify({
      ok: false,
      ...(e instanceof ReviewRequired ? { choices: e.choices, issues: [] } : {}),
      message: e instanceof Error ? e.message : "Workbook completion failed.",
    }),
  );
  process.exitCode = e instanceof ReviewRequired ? 2 : 1;
});
