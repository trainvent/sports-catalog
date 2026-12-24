import { ReviewRequired } from "../lib/workbook/xlsx/library.ts";
import { readFile, stat, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { generateDiary } from "../lib/workbook/xlsx/strategy-diary.ts";
import { XLSX_LIMITS } from "../lib/workbook/xlsx/package.ts";

try {
  const [input, output, flag, id, extra] = process.argv.slice(2);
  if (!input || !output || extra || (flag && (flag !== "--equipment" || !id)) || [input, output].some((path) => extname(path).toLowerCase() !== ".xlsx"))
    throw new Error("Usage: node scripts/plan-strategy.ts input.xlsx output.xlsx [--equipment ID]");
  if ((await stat(input)).size > XLSX_LIMITS.compressed) throw new Error("Workbook exceeds package limits.");
  const { bytes, ...report } = generateDiary(await readFile(input), id ? { default: id } : {});
  await writeFile(output, bytes, { flag: "wx", mode: 0o600 });
  console.log(JSON.stringify({ output, ...report }));
} catch (error) {
  if (error instanceof ReviewRequired) console.error(JSON.stringify(error.choices));
  else console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
