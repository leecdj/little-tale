/**
 * passwordFeedback.ts — 가입 폼의 **입력 중 피드백** 순수 판정.
 *
 * 왜 순수 함수인가: "언제 무엇을 보여줄지"가 컴포넌트 안에 인라인으로 있으면 회귀를 못 잡는다
 * (`chatEntryGate.ts`·`payStepGate.ts`와 같은 문법). 특히 **아직 안 친 상태**를 오류로 보여주는
 * 실수가 흔한데, 그건 폼을 열자마자 빨간 글씨가 뜨는 것이라 사용자를 쫓아낸다.
 *
 * 제출 시 판정(`validatePaymentAccountForm`)과 **규칙을 복제하지 않는다** — 여기는 "지금
 * 무엇을 보여줄까"만 정하고, 통과/차단은 끝까지 제출 검증이 결정한다. 최소 길이만 공유한다.
 */

/** 제출 검증(`payments.ts`)과 같은 값이어야 한다 — 안내와 실제 규칙이 다르면 사용자를 속인다. */
export const PASSWORD_MIN_LENGTH = 6;

export type FieldHint = { tone: "idle" | "ok" | "error"; message: string };

/** 아무것도 안 보여주는 상태(아직 입력 전). */
const IDLE: FieldHint = { tone: "idle", message: "" };

/**
 * 비밀번호 길이 힌트.
 * 비어 있으면 침묵한다 — 폼을 여는 순간 빨간 글씨가 뜨면 안 된다.
 */
export function passwordLengthHint(password: string): FieldHint {
  if (!password) return IDLE;
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { tone: "error", message: `${PASSWORD_MIN_LENGTH}자 이상 입력해주세요` };
  }
  return { tone: "ok", message: "사용할 수 있어요" };
}

/**
 * 비밀번호 확인 일치 힌트.
 *
 * ⚠️ **확인란이 비어 있으면 침묵한다.** 비밀번호만 치고 확인란으로 넘어가기 전에
 * "일치하지 않아요"가 뜨면, 사용자는 자기가 틀린 줄 알고 방금 친 비밀번호를 지운다.
 */
export function passwordMatchHint(password: string, confirm: string): FieldHint {
  if (!confirm) return IDLE;
  if (password === confirm) return { tone: "ok", message: "비밀번호가 일치해요" };
  return { tone: "error", message: "비밀번호가 일치하지 않아요" };
}
