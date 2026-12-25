import { DATA_RELEASE } from "../../../lib/config.ts";
import { WORKBOOK_MIME } from "../../../lib/workbook/generate.ts";
import { XLSX_UPLOAD_LIMIT } from "../lib/workbook-ui.ts";
import { WORKBOOK_LIMITS, validateWorkbookRequest } from "../../../lib/workbook/request.ts";
import type { CompletionWorkerMessage } from "./workbook-completion-worker.ts";
import { loadWorkbookCatalog } from "../lib/workbook-catalog.ts";
import { EXPORT_UI, PLAN_UI, COMPLETION_UI, COMPLETION_DE, COMPLETION_TIMEOUT_MS } from "../lib/workbook-ui.ts";

export function initWorkbookCompletion(root: HTMLElement) {
  const file = root.querySelector<HTMLInputElement>("[data-complete-file]")!,
    run = root.querySelector<HTMLButtonElement>("[data-complete-run]")!,
    download = root.querySelector<HTMLButtonElement>("[data-complete-download]")!,
    status = root.querySelector<HTMLElement>("[data-complete-status]")!,
    reload = root.querySelector<HTMLButtonElement>("[data-complete-reload]")!,
    review = root.querySelector<HTMLElement>("[data-complete-choices]")!,
    request = root.querySelector<HTMLTextAreaElement>("[data-export-input]")!;
  const step = root.querySelector<HTMLInputElement>("[data-plan-step]")!;
  const hint = root.querySelector<HTMLElement>("[data-plan-hint]")!;
  const locale = root.lang === "de" ? "de" : "en";
  const ui = PLAN_UI[locale];
  const UI = locale === "de" ? COMPLETION_DE : COMPLETION_UI;
  let revision = 0,
    worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    output: Uint8Array | undefined,
    choices: Record<string, string> = {};
  const message = (s: string) => {
    status.textContent = s;
    status.hidden = !s;
  };
  const stop = () => {
    worker?.terminate();
    worker = undefined;
    clearTimeout(timer);
  };
  const invalidate = (clear = false) => {
    revision++;
    stop();
    output = undefined;
    download.hidden = true;
    reload.hidden = true;
    run.disabled = !file.files?.length;
    message("");
    if (clear) {
      choices = {};
      review.replaceChildren();
      review.hidden = true;
    }
  };
  const updateStep = () => {
    file.value = "";
    hint.textContent = step.value === "start" ? ui.first : step.value === "plan" ? ui.second : UI.scope;
    invalidate(true);
  };
  if (!step.value) step.value = "refresh";
  updateStep();
  step.addEventListener("change", updateStep);
  file.addEventListener("change", () => invalidate(true));
  reload.addEventListener("click", () => window.location.reload());
  request.addEventListener("input", () => invalidate(true));
  root.querySelector("[data-export-file]")!.addEventListener("change", () => invalidate(true));
  run.addEventListener("click", async () => {
    invalidate();
    const selected = file.files?.[0],
      current = revision;
    if (!selected) return;
    if (selected.size > XLSX_UPLOAD_LIMIT) {
      message(UI.tooLarge);
      return;
    }
    if (!("Worker" in window)) {
      message(UI.unsupported);
      return;
    }
    run.disabled = true;
    message(ui.working);
    try {
      let selection: unknown,
        release = DATA_RELEASE;
      if (step.value === "refresh" && request.value.trim()) {
        if (new TextEncoder().encode(request.value).length > WORKBOOK_LIMITS.requestBytes)
          throw new Error(EXPORT_UI[locale].tooLarge);
        const result = validateWorkbookRequest(JSON.parse(request.value));
        if (!result.request) throw new Error(result.issues.map((i) => i.message).join(" "));
        selection = result.request;
        release = result.request.catalogRelease;
      }
      const [{ catalog, mapping }, buffer] = await Promise.all([
        step.value === "plan" ? { catalog: undefined, mapping: undefined } : loadWorkbookCatalog(release),
        selected.arrayBuffer(),
      ]);
      if (current !== revision) return;
      worker = new Worker(new URL("./workbook-completion-worker.ts", import.meta.url), { type: "module" });
      let ready = false;
      const finish = () => {
        stop();
        run.disabled = false;
      };
      worker.onerror = () => {
        if (current !== revision) return;
        finish();
        reload.hidden = ready;
        message(ready ? UI.interrupted : UI.startupFailed);
      };
      worker.onmessage = (event: MessageEvent<CompletionWorkerMessage>) => {
        if (current !== revision) return;
        if ("ready" in event.data) {
          if (ready) return;
          ready = true;
          try {
            worker!.postMessage(
              step.value === "plan"
                ? { step: "plan", choices, bytes: new Uint8Array(buffer) }
                : {
                    step: step.value,
                    bytes: new Uint8Array(buffer),
                    catalog,
                    mapping,
                    request: selection,
                    choices,
                  },
              [buffer],
            );
          } catch {
            finish();
            message(UI.interrupted);
          }
          return;
        }
        finish();
        const result = event.data;
        if (result.ok) {
          output = result.bytes;
          download.hidden = false;
          review.hidden = true;
          if ("step" in result) {
            message(
              result.step === "plan"
                ? ui.ready + " · " + result.sessions
                : [ui.targets, ...(result.missing.length ? [ui.missing, ...result.missing] : [])].join("\n"),
            );
            return;
          }
          message(
            UI.ready
              .replace("{exercises}", String(result.library.refreshed))
              .replace("{sessions}", String(result.scoring.sessions))
              .replace("{calculations}", String(result.scoring.calculations)) +
              (result.scoring.warnings.length ? " · " + UI.warning : ""),
          );
        } else {
          message(
            result.choices.length
              ? step.value === "plan" ? ui.chooseEquipment : ui.choose
              : result.issues.length
                ? result.issues.map((i) => `${i.location}: ${i.message}`).join("\n")
                : result.message,
          );
          review.replaceChildren();
          review.hidden = !result.choices.length;
          for (const choice of result.choices) {
            const label = document.createElement("label"),
              select = document.createElement("select"),
              title = document.createElement("span");
            title.textContent = choice.label;
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = step.value === "plan" ? ui.equipment : UI.placeholder;
            placeholder.disabled = true;
            placeholder.selected = true;
            select.append(placeholder);
            for (const candidate of choice.candidates) {
              const option = document.createElement("option");
              option.value = candidate.id;
              option.selected = choices[choice.key] === candidate.id;
              option.textContent = candidate.name;
              select.append(option);
            }
            select.addEventListener("change", () => {
              choices[choice.key] = select.value;
              invalidate();
            });
            label.append(title, select);
            review.append(label);
          }
        }
      };
      timer = setTimeout(() => {
        if (current !== revision) return;
        finish();
        message(UI.timeout);
      }, COMPLETION_TIMEOUT_MS);
    } catch (error) {
      if (current !== revision) return;
      stop();
      run.disabled = false;
      message(error instanceof SyntaxError ? EXPORT_UI[locale].invalidJson : error instanceof Error ? error.message : UI.failed);
    }
  });
  download.addEventListener("click", () => {
    if (!output) return;
    const url = URL.createObjectURL(new Blob([new Uint8Array(output).buffer], { type: WORKBOOK_MIME })),
      link = document.createElement("a");
    link.href = url;
    link.download =
      (file.files?.[0]?.name ?? "training.xlsx").replace(/\.xlsx$/i, "") +
      (step.value === "start"
        ? "-targets.xlsx"
        : step.value === "plan"
          ? "-training.xlsx"
          : "-completed.xlsx");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  window.addEventListener("pagehide", stop, { once: true });
}
