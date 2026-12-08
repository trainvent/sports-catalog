import { afterEach, expect, it, vi } from "vitest";
import { initWorkbookCompletion } from "../site/src/scripts/workbook-completion-page.ts";
import { COMPLETION_UI } from "../site/src/lib/workbook-ui.ts";
vi.mock("../site/src/lib/workbook-catalog.ts", () => ({
  loadWorkbookCatalog: vi.fn(async () => ({ catalog: { release: "0.4.1" } })),
}));

class Control {
  value = "";
  hidden = false;
  disabled = false;
  textContent = "";
  files = [{ name: "input.xlsx", arrayBuffer: async () => new ArrayBuffer(4) }];
  events = new Map<string, () => unknown>();
  replaceChildren = vi.fn();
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
  expect(f.controls.get("[data-complete-status]")!.textContent).not.toContain(
    "Check the file",
  );
  expect(f.controls.get("[data-complete-reload]")!.hidden).toBe(false);
  expect(f.controls.get("[data-complete-file]")!.files[0]!.name).toBe(
    "input.xlsx",
  );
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
  expect(f.controls.get("[data-complete-status]")!.textContent).toBe(
    COMPLETION_UI.interrupted,
  );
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
  expect(f.controls.get("[data-complete-status]")!.textContent).toContain(
    "48 sessions",
  );
  f.controls.get("[data-complete-file]")!.events.get("change")!();
  worker.onerror!();
  expect(f.controls.get("[data-complete-status]")!.textContent).toBe("");
  expect(f.controls.get("[data-complete-download]")!.hidden).toBe(true);
});
