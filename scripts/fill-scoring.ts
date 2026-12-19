import { parseArgs } from "node:util";
import { resolve, extname } from "node:path";
import { readFile, writeFile, rm, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { XlsxPackage, XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";
import { writeScoring } from "../lib/workbook/xlsx/scoring.ts";
import { buildScoringPlan } from "../lib/workbook/scoring/plan.ts";
import { prepareScoringBindings } from '../lib/workbook/xlsx/staged-strategy.ts';

const USAGE =
  "node scripts/fill-scoring.ts --workbook input.xlsx --output output.xlsx [--bindings bindings.json] [--check] [--json]";
async function main() {
  const { values } = parseArgs({
    options: {
      workbook: { type: "string" },
      output: { type: "string" },
      bindings: { type: "string" },
      check: { type: "boolean" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  if (!values.workbook || (!values.output && !values.check))
    throw new Error(USAGE);
  const input = resolve(values.workbook),
    output = values.output ? resolve(values.output) : undefined,
    reportPath = output?.replace(/\.xlsx$/i, ".scoring.json");
  if (
    extname(input).toLowerCase() !== ".xlsx" ||
    (output && (extname(output).toLowerCase() !== ".xlsx" || output === input))
  )
    throw new Error("Use an XLSX input and a separate new XLSX output.");
  if (!values.check)
    for (const path of [output!, reportPath!]) {
      try {
        await stat(path);
        throw new Error(`Output already exists: ${path}`);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
    }
  if ((await stat(input)).size > XLSX_LIMITS.compressed)
    throw new Error("Workbook exceeds package limits.");
  if (values.bindings && (await stat(values.bindings)).size > 512 * 1024)
    throw new Error("The bindings file is too large.");
  const source = await readFile(input),
    bindingBytes = values.bindings
      ? await readFile(values.bindings)
      : Buffer.from('{"version":1}'),
    bindings = JSON.parse(bindingBytes.toString()),
    book = new XlsxPackage(source);
  if (values.check) {
    const plan = buildScoringPlan(book.sheets, book.info, prepareScoringBindings(book,bindings));
    console.log(
      JSON.stringify({
        ok: true,
        version: 1,
        checked: true,
        calculations: plan.rows.length,
        sessions: plan.sessions.length,
        complete: !plan.warnings.length,
        warnings: plan.warnings,
      }),
    );
    return;
  }
  const result = writeScoring(book, bindings),
    report = {
      ...result,
      inputSha256: createHash("sha256").update(source).digest("hex"),
      bindingsSha256: createHash("sha256").update(bindingBytes).digest("hex"),
    };
  let created = false;
  try {
    await writeFile(output!, book.save(), { flag: "wx", mode: 0o600 });
    created = true;
    await writeFile(reportPath!, JSON.stringify(report, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (created) await rm(output!);
    throw e;
  }
  console.log(
    JSON.stringify({
      ok: true,
      version: 1,
      calculations: result.calculations,
      sessions: result.sessions,
      complete: result.complete,
      warnings: result.warnings,
      output,
      report: reportPath,
    }),
  );
}
main().catch((error: unknown) => {
  console.log(
    JSON.stringify({
      ok: false,
      issues: (error as { issues?: unknown }).issues ?? [
        {
          location: "$",
          code: "scoring_failed",
          message:
            error instanceof Error
              ? error.message
              : "Scoring generation failed.",
        },
      ],
    }),
  );
  process.exitCode = 1;
});
