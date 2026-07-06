/**
 * companionResponse.ts — companion 단일 콜 응답 매핑 (순수 함수, D1).
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ④ D1
 *
 * story-questions(companionNative)가 gpt-4o JSON 콜 결과를 프론트 응답 shape로 변환한다.
 * 순수 함수로 분리해 node:test 가능 (edge runtime은 deno check 불가 — 배포 후 프로브로 검증).
 *
 * INVARIANT: say와 choices는 *같은 attempt*에서 나온 atomic 페어여야 한다
 *   (best-of는 story-questions/index.ts가 attempt 단위로 유지 — 여긴 매핑만).
 */

export type CompanionChoice = { display: string; value: string; id?: string };

export interface CompanionResponse {
  /** join된 전체 텍스트 — book-gen·legacy·stripChoiceLines용. */
  question: string;
  /** say 버블 배열 — TTS 버블별·reveal용 (유효할 때만). */
  sayBubbles?: string[];
  /** 선택지 [{display,value}] — 프론트 hints 소비 (유효할 때만). */
  hints?: CompanionChoice[];
  /** 힌트 유형 — 기본 "direction". */
  hintType?: string;
}

/** choice가 { display, value } non-empty 페어인지 검사 (런타임 방어). */
function isValidChoice(c: unknown): c is CompanionChoice {
  if (!c || typeof c !== "object") return false;
  const rec = c as Record<string, unknown>;
  return (
    typeof rec.display === "string" &&
    rec.display.trim().length > 0 &&
    typeof rec.value === "string" &&
    rec.value.trim().length > 0
  );
}

/**
 * mapCompanionResponse — say[]/choices/hintType를 D1 응답 shape로 변환.
 *
 * - 유효(say 비어있지 않음 + choices 정확히 2개 valid)면:
 *     { question: say.join(" "), sayBubbles: say, hints: choices, hintType }
 * - 무효(say 빈배열 / choices 누락·불완전)면 안전 폴백:
 *     { question: say.join(" ") }  ← sayBubbles·hints·hintType 미포함 → 프론트 SR-1 가드가 기존 경로 폴백.
 *
 * question은 항상 채운다(폴백 상황에서도 join 결과가 상위 fail-open 텍스트로 쓰임).
 */
export function mapCompanionResponse(
  say: string[] | undefined,
  choices: unknown,
  hintType: unknown,
): CompanionResponse {
  const bubbles = Array.isArray(say)
    ? say.map((s) => String(s)).filter((s) => s.trim().length > 0)
    : [];
  const question = bubbles.join(" ").trim();

  const validChoices =
    Array.isArray(choices) && choices.length === 2 && choices.every(isValidChoice)
      ? (choices as CompanionChoice[]).map((c) => ({
          display: c.display,
          value: c.value,
          ...(typeof c.id === "string" && c.id ? { id: c.id } : {}),
        }))
      : null;

  // 유효 페어일 때만 additive 필드 포함 (say 비어있으면 폴백).
  if (bubbles.length > 0 && validChoices) {
    return {
      question,
      sayBubbles: bubbles,
      hints: validChoices,
      hintType: typeof hintType === "string" && hintType.trim() ? hintType : "direction",
    };
  }

  // 폴백: question만 (프론트 SR-1 가드 → 기존 story-hints 경로).
  return { question };
}
