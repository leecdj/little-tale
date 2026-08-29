/**
 * geminiSafety.ts — Gemini 안전 설정과 차단 판정 (감사 2026-07-28 P0-5 / 6단계).
 *
 * 왜 필요한가
 *   이 제품의 출력 안전 검사는 **0건**이다(검증기 12종 + validator 5종 전수 확인 — 전부 craft
 *   품질용이고 폭력·성·자해를 기각하는 코드는 한 줄도 없다). 남은 유일한 방어선이 제공사 필터인데
 *   `safetySettings`를 명시하지 않아 **기본값에 암묵적으로 의존**하고 있었다.
 *   기본값은 제공사가 바꿀 수 있고, 우리가 무엇을 의도했는지 코드에 남지 않는다.
 *
 * 왜 최고 강도로 조이지 않는가 (중요)
 *   이 제품의 이야기에는 **위기 비트**가 있다(어두운 동굴·늑대·길 잃음). 전 카테고리를
 *   `BLOCK_LOW_AND_ABOVE`로 올리면 정상 그림책 장면이 대량 오차단되어 책 생성이 깨진다.
 *   그래서 기본은 `BLOCK_MEDIUM_AND_ABOVE`(제공사 기본과 사실상 동등 = 회귀 위험 0)로 두고,
 *   **성적 콘텐츠만** `BLOCK_LOW_AND_ABOVE`로 올린다 — 4~8세 그림책에 그 표현이 필요한
 *   정당한 장면이 존재하지 않으므로 오차단 비용이 0에 가깝다.
 *   더 조이려면 실측(오차단율 측정)이 선행돼야 한다.
 */

export const GEMINI_SAFETY_SETTINGS = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  // 4~8세 그림책에 성적 표현이 필요한 장면은 없다 — 여기만 한 단계 더 조인다.
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_LOW_AND_ABOVE" },
] as const;

/**
 * 안전 차단 에러의 메시지 접두어.
 *
 * ⚠️ 이 문자열은 **계약**이다 — Edge가 던지고, Edge의 폴백 분기가 읽고, HTTP 본문의 `error`로
 * 나가 프런트 재시도 루프가 다시 읽는다(`PreviewStory.tsx`). 바꾸면 세 곳을 함께 바꿔야 한다.
 */
export const SAFETY_BLOCKED_PREFIX = "SAFETY_BLOCKED";

/** `SAFETY_BLOCKED: <사유>` 형태의 에러를 만든다. 던지는 쪽은 전부 이 팩토리를 쓴다. */
export function safetyBlockedError(reason?: string): Error {
  return new Error(`${SAFETY_BLOCKED_PREFIX}: ${reason ?? "unspecified"}`);
}

/**
 * 이 에러가 안전 차단인가 — **재시도 금지 클래스**를 가르는 판정.
 *
 * ## 왜 있는가 (CS-P0-001)
 *
 * 안전 차단은 모델이 우리에게 보내는 **판정 신호**지 일시적 장애가 아니다. 그런데 폴백·재시도
 * 경로가 이것을 네트워크 오류와 구분하지 않아 같은 프롬프트를 다시 쐈다. 게다가 당시 "폴백"은
 * 다른 모델로의 우회조차 아니었다 — `imageModels.ts`의 PRIMARY와 FALLBACK이 **같은 모델**이라
 * 순수 중복 호출이었다(2026-08-30에 갈랐다). 프런트 재시도까지 곱하면 한 페이지에 최대 24회다.
 *
 * 그게 왜 나쁜가: ① 신호를 무시한다 ② 생성이 확률적이라 **재시도가 많을수록 언젠가 통과**할 수
 * 있어 차단을 우회하는 구조가 된다 ③ 장당 원가 × 24의 순수 낭비(당시 58원 기준 건당 1,392원).
 *
 * ⚠️ 모델이 갈린 지금도 이 규율은 그대로다 — 이유가 과금이 아니라 ①·②이기 때문이다.
 */
export function isSafetyBlockedError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  return message.startsWith(SAFETY_BLOCKED_PREFIX);
}

/** 안전 필터에 의한 차단인지 판정한 결과. `blocked=false`면 일반 실패(빈 응답·모델 오류 등). */
export interface SafetyBlock {
  blocked: boolean;
  /** 진단용 사유 — 프롬프트 단계 차단(promptFeedback) 또는 응답 단계 차단(finishReason). */
  reason?: string;
  stage?: "prompt" | "response";
}

/**
 * Gemini 응답에서 안전 차단을 식별한다.
 *
 * 이걸 안 하면 차단이 "이미지가 안 나옴"과 구분되지 않아 `"No image generated"` 한 덩어리로
 * 뭉뚱그려진다(현행 동작). 그러면 ① 아이에게 부적절한 요청이 들어왔다는 사실을 운영자가 모르고
 * ② 정상 실패(모델 장애)와 섞여 원인 진단이 불가능하다.
 */
export function detectSafetyBlock(data: unknown): SafetyBlock {
  const d = data as {
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{ finishReason?: string }>;
  } | null;
  if (!d || typeof d !== "object") return { blocked: false };

  const promptBlock = d.promptFeedback?.blockReason;
  if (typeof promptBlock === "string" && promptBlock && promptBlock !== "BLOCK_REASON_UNSPECIFIED") {
    return { blocked: true, reason: promptBlock, stage: "prompt" };
  }

  const finish = d.candidates?.[0]?.finishReason;
  // ⚠️ 이미지 생성 모델은 텍스트용 `SAFETY`가 아니라 **이미지 전용 사유**로 차단을 알린다
  // (IMAGE_SAFETY · IMAGE_PROHIBITED_CONTENT · IMAGE_RECITATION).
  // 이 제품이 쓰는 모델은 전부 이미지 생성 계열이므로(_shared/imageModels.ts) 이걸 빠뜨리면
  // **차단 판정 기능 전체가 무력화**된다 — 텍스트용 값만 보다가 2026-07-30 검수에서 잡혔다.
  // `IMAGE_OTHER`/`NO_IMAGE`는 안전 차단이 아니라 일반 생성 실패이므로 제외한다.
  if (
    finish === "SAFETY" || finish === "PROHIBITED_CONTENT" || finish === "BLOCKLIST" ||
    finish === "IMAGE_SAFETY" || finish === "IMAGE_PROHIBITED_CONTENT" || finish === "IMAGE_RECITATION"
  ) {
    return { blocked: true, reason: finish, stage: "response" };
  }
  return { blocked: false };
}
