import {
  completeWorkbook,
  type CompletionInput,
  type CompletionResult,
} from "../../../lib/workbook/complete.ts";
import { ReviewRequired } from "../../../lib/workbook/xlsx/library.ts";
import { completeStrategy } from "../../../lib/workbook/xlsx/strategy.ts";
import { generateDiary } from "../../../lib/workbook/xlsx/strategy-diary.ts";

export type Job = (CompletionInput & { step?: "start" | "refresh" }) | { step: "plan"; bytes: Uint8Array; choices?: Record<string, string> };
export type Result =
  | CompletionResult
  | { ok: true; step: "start"; bytes: Uint8Array; missing: string[] }
  | { ok: true; step: "plan"; bytes: Uint8Array; sessions: number };

export function processWorkbook(job: Job): Result {
  try {
    if (job.step === "start") {
      const result = completeStrategy(job.bytes, job.catalog, job.choices);
      return {
        ok: true,
        step: "start",
        bytes: result.bytes,
        missing: result.strategy.unmatched?.map((item) => item.location + " · " + item.name) ?? [],
      };
    }
    if (job.step === "plan") {
      const { bytes, sessions } = generateDiary(job.bytes, job.choices);
      return { ok: true, step: "plan", bytes, sessions };
    }
    return completeWorkbook(job);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
      choices: error instanceof ReviewRequired ? error.choices : [],
      issues: [],
    };
  }
}
