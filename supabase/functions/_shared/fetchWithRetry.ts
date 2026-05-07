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
      const delayMs = 400 * 2 ** attempt + Math.floor(Math.random() * 250);
      console.warn(
        `Retryable response ${response.status}. Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries + 1})`,
      );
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
