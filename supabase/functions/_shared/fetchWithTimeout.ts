export interface FetchWithTimeoutOptions extends RequestInit {
  timeoutMs?: number;
}

/**
 * Deno Edge Function에서 외부 API 호출용 타임아웃 fetch
 * - 기존 signal이 있으면 함께 묶어서 가장 먼저 abort되는 쪽을 따름
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: FetchWithTimeoutOptions = {},
): Promise<Response> {
  const { timeoutMs = 25_000, signal, ...rest } = init;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const combined =
    signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;

  try {
    return await fetch(input, { ...rest, signal: combined });
  } finally {
    clearTimeout(timeoutId);
  }
}

