/**
 * 공유 링크 순수 로직 (F9) — URL 조립 + 서버 사유 번역. supabase 의존이 없어 node --test로 잠근다.
 * (`shareLink.ts`는 Edge 호출이 있어 `@/` alias 때문에 node에서 로드되지 않는다.)
 */

/** 공유 뷰어 경로 — `App.tsx`의 `/s/:token` 라우트와 이 함수가 유일한 짝. */
export function shareUrlFromToken(token: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/s/${token}`;
}

/**
 * 서버 사유 → 부모가 읽을 문장. 모르는 사유는 일반 문구로 뭉뚱그린다(내부 코드 노출 금지).
 * 순수 함수 — `shareLink.errors.test.ts`가 사유 4종을 잠근다.
 */
export function messageForError(code: string, status?: number): string {
  if (code.includes("illustrations")) return "그림이 아직 다 그려지지 않았어요. 잠시 후 다시 시도해 주세요.";
  if (code.includes("not purchased") || status === 402) return "결제한 책만 공유할 수 있어요.";
  if (code.includes("not completed") || code.includes("pages incomplete")) {
    return "책이 아직 완성되지 않았어요.";
  }
  return "링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.";
}
