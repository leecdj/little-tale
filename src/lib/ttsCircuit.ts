/**
 * ttsCircuit — 질문/버블 TTS 회로 차단기 (순수 모듈 상태, node:test 가능)
 *
 * 배경(2026-07-11): Typecast가 무료 계정 이상행동 감지로 403(UNUSUAL_ACTIVITY_DETECTED)을
 * 반환하면 모든 합성이 실패한다. 그 상태에서 버블마다 계속 재시도하면 차단을 악화시킬 뿐이라
 * 세션 내 TTS 시도를 멈춘다. 텍스트 폴백(1.5s 페이스)은 기존대로 동작 — 아이 플로우는 안 죽는다.
 *
 * 규칙:
 * - 429(rate limit) → 즉시 열림
 *   (클라이언트가 보는 429 = generate-tts 자체 rate limiter. Typecast의 403/429는
 *    서버 catch-all이 500으로 래핑해 내려오므로 "연속 실패" 규칙이 잡는다.)
 * - 그 외 실패(5xx·네트워크 예외=0) 연속 2회 → 열림 (단발 transient는 허용)
 * - 성공 → 연속 실패 카운터 리셋 (단, 이미 열렸으면 유지 — 새로고침으로만 리셋)
 */

const TTS_CIRCUIT_FAILURE_THRESHOLD = 2;

let consecutiveFailures = 0;
let open = false;

/** 열림 = 이 세션에선 TTS 요청을 보내지 않는다 (텍스트 폴백으로 진행). */
export function isTtsCircuitOpen(): boolean {
  return open;
}

export function recordTtsSuccess(): void {
  consecutiveFailures = 0;
}

/** status: HTTP 상태 코드, 네트워크 예외는 0. */
export function recordTtsFailure(status: number): void {
  consecutiveFailures++;
  if (status === 429 || consecutiveFailures >= TTS_CIRCUIT_FAILURE_THRESHOLD) {
    open = true;
  }
}

/** 테스트 전용 — 프로덕션 코드에서 호출 금지 (세션 리셋은 새로고침). */
export function resetTtsCircuit(): void {
  consecutiveFailures = 0;
  open = false;
}
