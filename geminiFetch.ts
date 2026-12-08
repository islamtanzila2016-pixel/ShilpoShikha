const RETRYABLE_STATUSES = new Set([429, 503]);
const MAX_ATTEMPTS = 3;
const INITIAL_DELAY_MS = 700;
const MAX_BACKOFF_MS = 8_000;
const MAX_RETRY_AFTER_MS = 15_000;

type RetryDelay = (milliseconds: number, signal?: AbortSignal | null) => Promise<void>;

export class GeminiRetryError extends Error {
  constructor(
    readonly status: number,
    readonly providerCode: string | undefined,
    readonly providerMessage: string | undefined,
    readonly retryAfterMs: number | undefined,
    readonly quotaExhausted: boolean,
  ) {
    super(providerMessage || `Gemini returned HTTP ${status}`);
    this.name = 'GeminiRetryError';
  }
}

function waitForRetry(milliseconds: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function retryAfterMs(headers: Headers): number | undefined {
  const retryAfterMilliseconds = headers.get('retry-after-ms');
  if (retryAfterMilliseconds !== null) {
    const parsedMilliseconds = Number(retryAfterMilliseconds);
    if (Number.isFinite(parsedMilliseconds) && parsedMilliseconds >= 0) {
      return parsedMilliseconds;
    }
  }

  const retryAfter = headers.get('retry-after');
  if (!retryAfter) return undefined;
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;

  const date = Date.parse(retryAfter);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

async function getProviderError(response: Response): Promise<{
  code?: string;
  message?: string;
  quotaExhausted: boolean;
}> {
  try {
    const body: unknown = await response.clone().json();
    if (typeof body !== 'object' || body === null || !('error' in body)) {
      return { quotaExhausted: false };
    }
    const error = body.error;
    if (typeof error !== 'object' || error === null) return { quotaExhausted: false };
    const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
    const details = 'details' in error ? JSON.stringify(error.details) : '';
    const code = 'status' in error && typeof error.status === 'string' ? error.status : undefined;
    return {
      code,
      message: message || undefined,
      quotaExhausted:
        /quota.{0,80}(?:exceeded|exhausted)|(?:exceeded|exhausted).{0,80}quota|per[_ ]day|billing.{0,40}(?:plan|limit)/i.test(
          `${message} ${details}`,
        ),
    };
  } catch {
    return { quotaExhausted: false };
  }
}

export function createGeminiFetch(
  fetchImplementation: typeof fetch = globalThis.fetch,
  wait: RetryDelay = waitForRetry,
): typeof fetch {
  return async (input, init) => {
    const signal = init?.signal;
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetchImplementation(input, init);
      if (!RETRYABLE_STATUSES.has(response.status)) {
        return response;
      }

      const serverDelay = retryAfterMs(response.headers);
      const providerError = await getProviderError(response);
      if (response.status === 429 && providerError.quotaExhausted && serverDelay === undefined) {
        throw new GeminiRetryError(
          response.status,
          providerError.code,
          providerError.message,
          undefined,
          true,
        );
      }
      if (serverDelay !== undefined && serverDelay > MAX_RETRY_AFTER_MS) {
        throw new GeminiRetryError(
          response.status,
          providerError.code,
          providerError.message,
          serverDelay,
          providerError.quotaExhausted,
        );
      }
      if (attempt >= MAX_ATTEMPTS) {
        throw new GeminiRetryError(
          response.status,
          providerError.code,
          providerError.message,
          serverDelay,
          providerError.quotaExhausted,
        );
      }

      const exponentialDelay = Math.min(INITIAL_DELAY_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);
      const jitteredDelay = Math.round(exponentialDelay * (0.5 + Math.random()));
      const delay = serverDelay ?? jitteredDelay;
      console.warn(
        `Gemini returned HTTP ${response.status}; retrying attempt ${attempt + 1}/${MAX_ATTEMPTS} after ${delay}ms.`,
      );
      await wait(delay, signal);
    }
  };
}
