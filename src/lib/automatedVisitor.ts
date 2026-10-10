/**
 * [2026-10-10 마케팅 지시서 1-6] 사람이 아닌 방문 판정 — 광고를 게시하기도 전에 광고 꼬리표 방문 35건(머묾 31)이 잡혔다
 * (메타가 초안 링크를 점검하며 들어온 것으로 추정). 크롤러·자동화 브라우저는 퍼널에 세지 않는다.
 * 🔴 서버 `supabase/functions/_shared/automatedVisitor.ts`와 **같은 정규식**이다(`automatedVisitor.test.ts`가 잠근다).
 */
export const AUTOMATED_UA = /facebookexternalhit|meta-external(agent|fetcher)|facebot|headlesschrome|lighthouse|googlebot|bingbot|yandexbot|duckduckbot|ahrefsbot|semrushbot|crawler|spider/i;

export function isAutomatedVisitor(ua: string, webdriver: boolean): boolean {
  return webdriver || AUTOMATED_UA.test(ua);
}
