import { fetchWithTimeout, FetchWithTimeoutOptions } from "./fetchWithTimeout.ts";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

export interface FetchWithRetryOptions extends FetchWithTimeoutOptions {
  maxRetries?: number;
}

/**
 * fetchWithTimeout에 지수 백오프 재시도 로직을 추가한 래퍼.
 * 429(rate limit), 500/502/503/504(서버 오류) 응답 시 자동 재시도.
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: FetchWithRetryOptions = {},
): Promise<Response> {
  const { maxRetries = 2, ...fetchInit } = init;

  let lastResponse: Response | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchWithTimeout(input, fetchInit);

      if (!RETRYABLE_STATUS.has(response.status) || attempt === maxRetries) {
        return response;
      }

      lastResponse = response;

      // 429 Rate Limit: Retry-After 헤더 우선, 없으면 긴 backoff
      let delayMs: number;
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        if (retryAfter) {
          // Retry-After can be seconds (number) or HTTP date — try parsing as number first
          const parsed = parseInt(retryAfter, 10);
          if (!isNaN(parsed) && parsed > 0) {
            delayMs = Math.min(parsed * 1000, 30_000); // cap at 30s
          } else {
            // HTTP date or invalid: fallback to long backoff
            delayMs = attempt === 0 ? 5_000 : 15_000;
          }
        } else {
          // No header: long backoff (5s, 15s)
          delayMs = attempt === 0 ? 5_000 : 15_000;
        }
        delayMs += Math.floor(Math.random() * 500); // jitter
        console.warn(
          `Rate limit (429). Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries + 1})`,
        );
      } else {
        // 5xx and other retryable: keep existing short backoff
        delayMs = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        console.warn(
          `Retryable response ${response.status}. Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries + 1})`,
        );
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      if (attempt === maxRetries) throw error;

      const delayMs = 400 * 2 ** attempt + Math.floor(Math.random() * 250);
      console.warn(
        `Network error. Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries + 1})`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return lastResponse!;
}
