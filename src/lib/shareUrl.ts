/**
 * 공유 링크 URL 조립 (F9) — 순수. supabase 의존이 없어 node --test로 잠근다.
 * (`shareLink.ts`는 Edge 호출이 있어 `@/` alias 때문에 node에서 로드되지 않는다.)
 */

/** 공유 뷰어 경로 — `App.tsx`의 `/s/:token` 라우트와 이 함수가 유일한 짝. */
export function shareUrlFromToken(token: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/s/${token}`;
}
