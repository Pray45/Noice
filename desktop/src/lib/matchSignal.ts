let active: AbortSignal | undefined;

export function withMatchSignal<T>(signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  active = signal;
  try {
    return run();
  } finally {
    active = undefined;
  }
}

export function currentMatchSignal(): AbortSignal | undefined {
  return active;
}
