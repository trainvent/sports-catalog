import {
  completeWorkbook,
  type CompletionInput,
} from "../../../lib/workbook/complete.ts";
import type { CompletionResult } from "../../../lib/workbook/complete.ts";
export type CompletionWorkerMessage = { ready: true } | CompletionResult;
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<CompletionInput>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
scope.onmessage = (event) => {
  const result = completeWorkbook(event.data);
  if (result.ok)
    scope.postMessage(result, [result.bytes.buffer as ArrayBuffer]);
  else scope.postMessage(result);
};
scope.postMessage({ ready: true });
