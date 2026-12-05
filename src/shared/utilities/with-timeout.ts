/** Raised when a backend call takes longer than allowed. */
export class TimeoutError extends Error {
  override readonly name = "TimeoutError";

  constructor(label: string, ms: number) {
    super(`${label} did not respond within ${ms} ms`);
  }
}

/**
 * Fails a slow call instead of leaving a page loading for ever. The
 * underlying call is not cancelled; its late result is ignored.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
