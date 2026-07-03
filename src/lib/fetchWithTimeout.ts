/**
 * fetchWithTimeout — AbortController 기반 타임아웃 fetch (공유 util).
 * StoryStudio(20p 생성)·PreviewStory(미리보기 async split)가 공통으로 쓴다.
 */
export const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
};
