/**
 * ttsRequestShape — generate-tts 요청의 **kind별 필수 필드** 판정 (순수, zod 무관).
 *
 * 🔴 왜 zod 스키마 밖으로 뺐나 (2026-08-27 검수에서 실제 사고를 겪고):
 *    `validateRequestBody.ts`는 zod를 **Deno URL**로 임포트해서 node 테스트가 파일을
 *    로드조차 못 하고, `tsconfig.app.json`의 include가 `["src","api"]`뿐이라
 *    `supabase/functions/`는 **typecheck 대상도 아니다.** 즉 그 파일 안의 런타임 로직은
 *    typecheck·node·vitest 어느 그물에도 안 걸린다.
 *    실제로 그 사각지대에서 `.superRefine`이 엉뚱한 스키마 둘에까지 붙어
 *    `story-hints`·`chat-summary-titles`가 **모든 요청을 400으로 거부**하는 회귀가 났고,
 *    `npm run verify`는 전부 그린이었다. 판정 로직이 여기 있으면 그물에 걸린다.
 */

export type TtsKind = "page" | "question" | "turn";

/** 이 요청에서 빠진 필수 필드. 없으면 null. */
export function missingFieldForKind(
  kind: TtsKind,
  body: { text?: string; bubbles?: readonly string[] },
): "text" | "bubbles" | null {
  if (kind === "turn") return body.bubbles?.length ? null : "bubbles";
  return body.text ? null : "text";
}
