/**
 * errorInWorld.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 에러 순간의 아이 채널: 어른 토스트(부모 채널)와 별개로, 컴패니언이 세계 안에서
 * 재시도를 청한다 — "내 답이 말없이 사라졌다"는 체감 제거 (몰입 스프린트 S7).
 * 문구는 고정 1종(결정론) — 테마·이름 치환 없음(누수 위험 0).
 */
export const RETRY_BUBBLE_TEXT = '앗! 이야기가 잠깐 딴 길로 샜나 봐. 카드를 다시 골라줄래?';

/** 시퀀서·TTS 파이프라인에 태울 단일 버블 배열 */
export function retrySayBubbles(): string[] {
  return [RETRY_BUBBLE_TEXT];
}

/** 아이 채널 기본 폴백(무슨 에러인지 모를 때). */
export const CHILD_SAFE_FALLBACK = '앗, 잠깐 멈췄네. 다시 해볼까?';

/**
 * 에러 → **아이가 봐도 되는 한글 문구**. 원문은 절대 새지 않는다.
 *
 * ## 왜 필요한가 (2026-07-26 감사)
 * 기존 `friendlyErrorDescription`(StoryStudio)은 3개 패턴만 잡고 **`return rawMessage`로
 * 폴스루**했다. 그래서 아이 화면에 이런 것들이 떴다:
 * - `"Failed to fetch"` · `"NetworkError when attempting to fetch resource."`
 * - `String(e)` 결과인 `"[object Object]"`
 * - 서버 원문과 HTTP 상태번호 — `"잠시 후 다시 시도해주세요. (503)"`
 * - Supabase 영문 — `"Email not confirmed"`
 *
 * ## 설계 — 화이트리스트
 * 아는 패턴만 한글로 바꾸고 **모르면 fallback**을 준다. 블랙리스트(위험한 것만 거르기)는
 * 새 에러 문구가 생길 때마다 뚫린다 — 실제로 그렇게 뚫려 있었다.
 * **어떤 입력에도 원문을 반환하지 않는다**(테스트로 고정).
 */
export function toChildSafeMessage(err: unknown, fallback: string = CHILD_SAFE_FALLBACK): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  // 네트워크 — 지하철·엘리베이터에서 가장 흔하다
  if (/fail(ed)? to fetch|networkerror|network request|load failed|offline|err_internet/i.test(raw)) {
    return '인터넷이 잠깐 멀어졌나 봐. 다시 해볼까?';
  }
  // 시간 초과
  if (/timeout|timed out|abort/i.test(raw)) {
    return '조금 오래 걸리고 있어. 다시 해볼까?';
  }
  // 혼잡 — 레이트리밋(429)·공급자 과부하
  if (/rate.?limit|too many requests|\b429\b|overload/i.test(raw)) {
    return '지금 친구들이 많이 왔대! 잠깐 뒤에 다시 해줄래?';
  }
  // 서버 오류 — 5xx·공급자 장애
  if (/\b5\d\d\b|server error|internal error|bad gateway|unavailable/i.test(raw)) {
    return '잠깐 문제가 생겼어. 다시 해볼까?';
  }
  // 그 외 전부 — 원문 금지
  return fallback;
}

/**
 * Q1 자동 재시도 지연. 즉시 재시도는 순단(엘리베이터·지하철·콜드스타트)을 못 넘고,
 * 너무 길면 아이가 "멈췄다"고 느낀다 — 기존 TypingIndicator가 떠 있는 채로 흡수되는 길이.
 */
export const FIRST_QUESTION_AUTO_RETRY_DELAY_MS = 2000;

/**
 * Q1 생성 실패를 **조용히 한 번 다시 해볼 것인가**. false면 아이에게 재시도 버튼을 준다.
 *
 * 원칙 하나: **재시도로 풀릴 실패만 자동 재시도한다.**
 * - 혼잡(429)은 2초 뒤에도 혼잡이고, 자동 재시도는 **부하를 더한다** → 즉시 버튼.
 * - 크레딧 부족(402)은 재시도로 안 풀린다 → 즉시 버튼.
 * - 모르는 실패도 재시도하지 않는다(fail-closed) — 정체를 모르는 것을 서버에 다시 던지느니
 *   아이 손에 결정권을 주는 쪽이 안전하다.
 *
 * 상한 1회. 두 번째부터는 자동으로 매달리지 않고 버튼을 보여준다 —
 * 자동 재시도가 길어지면 아이는 그냥 "안 되는 화면"을 오래 보는 것이다.
 *
 * ⚠️ 판정 순서 주의: **재시도 금지 패턴을 먼저** 본다. 나중에 보면 5xx 패턴이
 *    `502`를 물듯이 넓은 정규식이 금지 대상을 먼저 삼킬 수 있다.
 */
export function shouldAutoRetryFirstQuestion(err: unknown, attempt: number): boolean {
  if (attempt >= 1) return false;
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  // ── 재시도 금지 (먼저 판정) ──
  if (/rate.?limit|too many requests|\b429\b|overload/i.test(raw)) return false;
  if (/\b402\b|credit|quota|insufficient/i.test(raw)) return false;

  // ── 일시적 — 대부분이 여기 ──
  if (/fail(ed)? to fetch|networkerror|network request|load failed|offline|err_internet/i.test(raw)) return true;
  if (/timeout|timed out|abort/i.test(raw)) return true;
  if (/\b5\d\d\b|server error|internal error|bad gateway|unavailable/i.test(raw)) return true;

  return false;
}
