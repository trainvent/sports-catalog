import { afterEach, expect, it, vi } from "vitest";
import { initWorkbookCompletion } from "../site/src/scripts/workbook-completion-page.ts";
import { WORKBOOK_REQUEST_VERSION } from "../lib/workbook/request.ts";
import { COMPLETION_UI } from "../site/src/lib/workbook-ui.ts";
vi.mock("../site/src/lib/workbook-catalog.ts", () => ({
  loadWorkbookCatalog: vi.fn(async () => ({ catalog: { release: "0.4.1" } })),
}));

class Control {
  closest() {
    return null;
  }
  value = "";
  hidden = false;
  disabled = false;
  textContent = "";
  files = [{ name: "input.xlsx", arrayBuffer: async () => new ArrayBuffer(4) }];
  events = new Map<string, () => unknown>();
  replaceChildren = vi.fn();
  dispatchEvent(event: Event) {
    this.events.get(event.type)?.();
  }
  addEventListener(name: string, listener: () => unknown) {
    this.events.set(name, listener);
  }
}
class WorkerStub {
  static current: WorkerStub;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    WorkerStub.current = this;
  }
}
function fixture() {
  const controls = new Map<string, Control>();
  const root = {
    querySelector: (name: string) => {
      if (!controls.has(name)) controls.set(name, new Control());
      return controls.get(name)!;
    },
  };
  const reload = vi.fn();
  vi.stubGlobal("Worker", WorkerStub);
  vi.stubGlobal("window", {
    Worker: WorkerStub,
    addEventListener: vi.fn(),
    location: { reload },
  });
  initWorkbookCompletion(root as unknown as HTMLElement);
  return {
    controls,
    reload,
    start: () => controls.get("[data-complete-run]")!.events.get("click")!(),
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("treats a worker script load failure as a page startup failure, keeping the selected file and offering reload", async () => {
  const f = fixture();
  await f.start();
  WorkerStub.current.onerror!();
  expect(f.controls.get("[data-complete-status]")!.textContent).toBe(
    "The workbook tool could not start. Reload this page and try again.",
  );
  expect(f.controls.get("[data-complete-status]")!.textContent).not.toContain("Check the file");
  expect(f.controls.get("[data-complete-reload]")!.hidden).toBe(false);
  expect(f.controls.get("[data-complete-file]")!.files[0]!.name).toBe("input.xlsx");
  f.controls.get("[data-complete-reload]")!.events.get("click")!();
  expect(f.reload).toHaveBeenCalledOnce();
});
it("waits for worker startup before sending the workbook and keeps processing failures separate", async () => {
  const f = fixture();
  await f.start();
  const worker = WorkerStub.current;
  expect(worker.postMessage).not.toHaveBeenCalled();
  worker.onmessage!({ data: { ready: true } });
  expect(worker.postMessage).toHaveBeenCalledOnce();
  expect(worker.terminate).not.toHaveBeenCalled();
  worker.onerror!();
  expect(f.controls.get("[data-complete-status]")!.textContent).toBe(COMPLETION_UI.interrupted);
  expect(f.controls.get("[data-complete-reload]")!.hidden).toBe(true);
});
it("shows a completed download after the ready handshake and ignores a cancelled worker error", async () => {
  const f = fixture();
  await f.start();
  const worker = WorkerStub.current;
  worker.onmessage!({ data: { ready: true } });
  worker.onmessage!({
    data: {
      ok: true,
      bytes: new Uint8Array([1]),
      library: { refreshed: 38 },
      scoring: { sessions: 48, calculations: 216, warnings: [] },
    },
  });
  expect(f.controls.get("[data-complete-download]")!.hidden).toBe(false);
  expect(f.controls.get("[data-complete-status]")!.textContent).toContain("48 sessions");
  f.controls.get("[data-complete-file]")!.events.get("change")!();
  worker.onerror!();
  expect(f.controls.get("[data-complete-status]")!.textContent).toBe("");
  expect(f.controls.get("[data-complete-download]")!.hidden).toBe(true);
});
it("keeps the two planning passes separate from standard refresh", async () => {
  const f = fixture();
  const control = f.controls.get("[data-plan-step]")!;
  for (const step of ["start", "plan"]) {
    control.value = step;
    control.events.get("change")!();
    expect(f.controls.get("[data-complete-download]")!.hidden).toBe(true);
    await f.start();
    const worker = WorkerStub.current;
    worker.onmessage!({ data: { ready: true } });
    expect(worker.postMessage.mock.calls[0]![0].step).toBe(step);
    worker.onmessage!({
      data: { ok: true, step, bytes: new Uint8Array([0]), sessions: 60, missing: ["Arm swings"] },
    });
    expect(f.controls.get("[data-complete-status]")!.textContent).toContain(
      step === "start" ? "Arm swings" : "60",
    );
  }
});

it("includes the reviewed export list only when updating an existing workbook", async () => {
  const f = fixture();
  const request = {
    version: WORKBOOK_REQUEST_VERSION, catalogRelease: "0.4.1", language: "de",
    exercises: [{ key: "selection-1", variantId: "pull-up", setupId: "straight-bar" }],
  };
  const selection = f.controls.get("[data-export-request]")!;
  selection.value = JSON.stringify(request);
  const step = f.controls.get("[data-plan-step]")!;
  for (const mode of ["start", "plan", "refresh"]) {
    step.value = mode;
    step.events.get("change")!();
    await f.start();
    const worker = WorkerStub.current;
    worker.onmessage!({ data: { ready: true } });
    const sent = worker.postMessage.mock.calls[0]![0];
    if (mode === "refresh") expect(sent.request).toMatchObject(request);
    else expect(sent.request).toBeUndefined();
  }
  selection.value = "";
  selection.events.get("input")!();
  expect(WorkerStub.current.terminate).toHaveBeenCalledOnce();
});
