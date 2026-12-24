import { readFile, stat, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { generateDiary } from "../lib/workbook/xlsx/strategy-diary.ts";
import { XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";

try {
  const [input, output, extra] = process.argv.slice(2);
  if (!input || !output || extra || [input, output].some((path) => extname(path).toLowerCase() !== ".xlsx"))
    throw new Error("Usage: node scripts/plan-strategy.ts input.xlsx output.xlsx");
  if ((await stat(input)).size > XLSX_LIMITS.compressed) throw new Error("Workbook exceeds package limits.");
  const { bytes, ...report } = generateDiary(await readFile(input));
  await writeFile(output, bytes, { flag: "wx", mode: 0o600 });
  console.log(JSON.stringify({ output, ...report }));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
