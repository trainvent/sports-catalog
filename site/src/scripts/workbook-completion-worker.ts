import { processWorkbook, type Job, type Result } from "../lib/workbook-steps.ts";
export type CompletionWorkerMessage = { ready: true } | Result;
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Job>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
scope.onmessage = (event) => {
  const result = processWorkbook(event.data);
  if (result.ok) scope.postMessage(result, [result.bytes.buffer as ArrayBuffer]);
  else scope.postMessage(result);
};
scope.postMessage({ ready: true });
