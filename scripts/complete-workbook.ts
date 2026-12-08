import { parseArgs } from "node:util";
import { readFile, writeFile, stat, rm } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { createHash } from "node:crypto";
import { completeWorkbook } from "../lib/workbook/complete.ts";
import { XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";
const USAGE =
  "node scripts/complete-workbook.ts --workbook input.xlsx --output output.xlsx --catalog catalog.json [--mappings workbook-mappings.json] [--request request.json] [--choices choices.json] [--bindings bindings.json]";
async function main() {
  const { values } = parseArgs({
    options: Object.fromEntries(
      [
        "workbook",
        "output",
        "catalog",
        "mappings",
        "request",
        "choices",
        "bindings",
      ].map((k) => [k, { type: "string" as const }]),
    ) as Record<string, { type: "string" }>,
  });
  if (!values.workbook || !values.output || !values.catalog)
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
  if ((await stat(input)).size > XLSX_LIMITS.compressed)
    throw new Error("Workbook exceeds package limits.");
  const json = async (path: string | undefined) => {
    if (!path) return undefined;
    if ((await stat(path)).size > 25 * 1024 * 1024)
      throw new Error("JSON file is too large.");
    return JSON.parse(await readFile(path, "utf8"));
  };
  const bytes = new Uint8Array(await readFile(input)),
    catalog = await json(values.catalog),
    mappings = await json(values.mappings);
  const result = completeWorkbook({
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
          scoring: result.scoring,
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
  console.log(
    JSON.stringify({
      ok: true,
      output,
      library: result.library,
      sessions: result.scoring.sessions,
      calculations: result.scoring.calculations,
      warnings: result.scoring.warnings,
    }),
  );
}
main().catch((e) => {
  console.log(
    JSON.stringify({
      ok: false,
      message: e instanceof Error ? e.message : "Workbook completion failed.",
    }),
  );
  process.exitCode = 1;
});
