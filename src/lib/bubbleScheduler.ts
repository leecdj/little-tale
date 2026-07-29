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

/**
 * - userTapped: 아이가 화면을 탭해 "다음"을 요청 (감사 P1 A-1)
 *   그림책 앱의 보편 문법이 "탭=다음"인데 이 시퀀서엔 입력 경로가 아예 없어서,
 *   text-only 모드에선 한 턴 최대 ~19.5초를 앞당길 방법이 없었다(그 전엔 선택지도 안 뜬다).
 *   기존 3신호와 **완전히 동등**하게 취급한다 — 게이트가 이미 idempotent라 경합도 안전하다.
 */
export type BubbleSignal = "audioEnded" | "timerFired" | "audioErrored" | "userTapped";

/**
 * 버블 하나의 완료 여부 판단 (순수).
 * 네 신호 중 하나라도 수신 → true (어느 것이 먼저 와도 체인은 완주한다).
 */
export function shouldAdvance(signals: Set<BubbleSignal>): boolean {
  return (
    signals.has("audioEnded") ||
    signals.has("timerFired") ||
    signals.has("audioErrored") ||
    signals.has("userTapped")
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

// ── 동기화 v2 (2026-07-10 스펙): reveal = 오디오 재생 시작과 동시. 타이머는 진짜 폴백으로 강등. ──

/** 오디오 준비(합성+URL) 대기 상한 — 초과 시 텍스트 우선(체인은 절대 안 멈춤).
 * 6500ms 근거(2026-07-11 실측): 콜드 캐시 Typecast 합성 4.5~5.5s — 구 4000은 첫 버블이
 * 수백 ms 차이로 텍스트 모드로 빠짐. 대기 중엔 마스코트 인디케이터가 보임. */
export const REVEAL_AUDIO_WAIT_CAP_MS = 6500;
/** 오디오 없이 진행할 때의 버블 페이스 + 오류 시 최소 노출 시간 */
export const BUBBLE_FALLBACK_TIMER_MS = 1500;
/** 재생 시작 후 onended 미도착 안전망 (브라우저 stall 등) */
export const BUBBLE_SAFETY_CAP_MS = 30000;

export type BubbleMode = "audio" | "textOnly";

/** 이 버블을 오디오와 함께 시작할지, 텍스트만으로 진행할지 (순수). */
export function decideBubbleMode(opts: {
  enabled: boolean;
  unlocked: boolean;
  audioUrlReady: boolean;
}): BubbleMode {
  return opts.enabled && opts.unlocked && opts.audioUrlReady ? "audio" : "textOnly";
}

/** 재생 중 오류 시 남은 최소 노출 시간 — 버블이 0초 만에 스치는 것 방지 (순수). */
export function remainingMinDisplayMs(
  elapsedSinceRevealMs: number,
  minDisplayMs: number = BUBBLE_FALLBACK_TIMER_MS,
): number {
  return Math.max(0, minDisplayMs - elapsedSinceRevealMs);
}

/** 텍스트 전용 모드(읽어주기 OFF) 버블 노출 시간 — 글자수 비례, 어림값(2026-07-13, 2026-07-14 재조정).
 *  ④ 버블 통합(짧게 안 쪼개기)으로 긴 버블이 생기면서 고정 1.5초로는 못 읽고 넘어가는
 *  문제 방지. 짧은 버블은 기존 1.5초 그대로, 긴 버블만 늘어남. 사용자 실사용 피드백으로
 *  90ms/5000ms → 130ms/6500ms 상향(여전히 어림값 — 더 느리게 느껴지면 추가 조정).*/
const TEXT_ONLY_MS_PER_CHAR = 130;
const TEXT_ONLY_MAX_MS = 6500;

export function textOnlyDisplayMs(text: string): number {
  return Math.min(TEXT_ONLY_MAX_MS, Math.max(BUBBLE_FALLBACK_TIMER_MS, text.length * TEXT_ONLY_MS_PER_CHAR));
}
