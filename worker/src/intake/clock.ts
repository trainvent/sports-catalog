let current: () => number = () => Date.now();

export function now(): number {
  return current();
}

/** Test seam for retention and backoff timing. */
export function setClock(fn: () => number): void {
  current = fn;
}

export function resetClock(): void {
  current = () => Date.now();
}
