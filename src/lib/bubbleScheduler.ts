/**
 * bubbleScheduler — 순수 로직 (node:test 가능, React 의존 없음)
 *
 * 각 버블의 "다음 진행 여부"를 결정하는 상태 머신.
 * - audioEnded: 오디오 정상 재생 후 onended 이벤트
 * - timerFired: 버블별 폴백 타이머 (isAudioUnlocked=false / 429 / 오류 시 보장)
 * - audioErrored: fetch 실패·play() 예외 — 타이머 폴백으로 진행
 *
 * 불변: 체인은 반드시 완주한다 (어느 신호가 먼저 와도 advance).
 */

export type BubbleSignal = "audioEnded" | "timerFired" | "audioErrored";

/**
 * 버블 하나의 완료 여부 판단 (순수).
 * audioEnded 또는 timerFired 또는 audioErrored 중 하나라도 수신 → true.
 */
export function shouldAdvance(signals: Set<BubbleSignal>): boolean {
  return (
    signals.has("audioEnded") ||
    signals.has("timerFired") ||
    signals.has("audioErrored")
  );
}

/**
 * 각 버블에 대한 독립적인 신호 수집기.
 * 첫 번째 advance-triggering 신호에 콜백 `onAdvance`를 1회만 호출.
 * 이후 추가 신호는 무시 (idempotent).
 */
export function createBubbleGate(onAdvance: () => void): {
  receive: (signal: BubbleSignal) => void;
} {
  let advanced = false;
  const received = new Set<BubbleSignal>();

  function receive(signal: BubbleSignal): void {
    if (advanced) return; // 이미 진행했으면 무시
    received.add(signal);
    if (shouldAdvance(received)) {
      advanced = true;
      onAdvance();
    }
  }

  return { receive };
}
