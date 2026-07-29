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
