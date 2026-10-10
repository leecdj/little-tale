/** 사람이 아닌 방문(크롤러) — 클라 `src/lib/automatedVisitor.ts`와 같은 정규식. 마케팅 지시서 1-6(2026-10-10). */
export const AUTOMATED_UA = /facebookexternalhit|meta-external(agent|fetcher)|facebot|headlesschrome|lighthouse|googlebot|bingbot|yandexbot|duckduckbot|ahrefsbot|semrushbot|crawler|spider/i;

export function isAutomatedUserAgent(ua: string | null): boolean {
  return !!ua && AUTOMATED_UA.test(ua);
}
