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

/**
 * 버블의 **비동기 연속**(TTS 준비 완료 콜백)이 지금도 유효한가.
 *
 * 탭-스킵 도입 전에는 이 연속만이 gate를 열 수 있어 "이미 진행했는데 뒤늦게 실행"이
 * 구조적으로 불가능했다. 이제 탭이 TTS 페치를 앞지를 수 있으므로, 연속 진입점에서
 * **이미 진행했는지**를 반드시 확인해야 한다. 안 하면 지나간 버블의 오디오가 뒤늦게
 * 재생돼 현재 음성과 겹치고(두 목소리), reveal count가 되감겨 떴던 버블이 사라진다.
 */
export function isContinuationValid(opts: { seqMatches: boolean; alreadyAdvanced: boolean }): boolean {
  return opts.seqMatches && !opts.alreadyAdvanced;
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

/**
 * [S11 · 감사 A-2] 버블1 "텍스트-먼저" 대상인가 (순수).
 *
 * 턴 시작~첫 버블 표시가 TTS 준비 대기(콜드 합성 4.5~5.5s, 상한 REVEAL_AUDIO_WAIT_CAP_MS)에
 * 직렬로 묶여 매 턴 최대 ~7s 점 3개만 보였다. 첫 버블에 한해 **reveal(표시)만 앞당기고**
 * advance 게이트·프리페치 시점·요청 수는 현행 유지 — 오디오는 도착하면 그때 재생(늦은 합류).
 * 동기화 v2("reveal=재생 시작과 동시")의 예외는 이 표시 시각 하나뿐이다.
 *
 * 단일 버블 턴(피날레 마무리·오류 재시도)은 제외 — 즉시 reveal하면 reveal 대기 인디케이터가
 * 사라진 "무표시·무음 정적"이 되고(설계검토 W3), 피날레 낭독 게이트 전제도 다르다.
 */
export function shouldEagerRevealFirstBubble(opts: { index: number; bubbleCount: number }): boolean {
  return opts.index === 0 && opts.bubbleCount >= 2;
}

/**
 * [B안 · CEO 확정 2026-07-30] 첫 버블 글+음성 동기 그레이스.
 *
 * S11의 즉시 텍스트-먼저는 "글이 먼저 뜨고 음성이 2~3초 뒤에 끼어드는" 어긋남을 만들었다
 * (이름 포함 첫 버블 = 매 세션 콜드 합성 ~3s — CEO 실기기 관측). 오디오를 원할 때(설정 ON+언락)
 * 첫 버블 표시를 이 시간만큼만 미뤄, 그 안에 음성이 준비되면 **글과 음성이 동시에** 시작한다.
 * 못 준비되면 그레이스 만료 시 텍스트-먼저(현행)로 폴백 — S11이 없앤 "7초 점 3개"로는
 * 안 돌아간다(상한이 그 1/3 이하). 시작 탭 프리페치(q1VoicePrefetch)가 있어 대부분 안에 든다.
 * ⚠️ 계약: REVEAL_AUDIO_WAIT_CAP_MS보다 짧아야 한다 — 그레이스 만료(텍스트 폴백) 뒤에도
 * 캡까지의 남은 창에서 오디오 도착 시 늦은 합류(T1)가 이어받는 이중 폴백 구조.
 */
export const FIRST_BUBBLE_SYNC_GRACE_MS = 2500;

/**
 * [T1 · RC2 2026-07-30] 대기 상한(REVEAL_AUDIO_WAIT_CAP_MS) 초과로 텍스트-먼저 진행한 버블에
 * 늦게 도착한 오디오를 합류시킬지 (순수).
 *
 * 왜: 이름이 든 첫 버블은 스토리 스코프 캐시라 **세션마다 콜드 합성**(전역 q9/ 공유 불가 —
 * 보안 P0-4)이고, 모바일 RTT에선 6.5s 상한을 넘긴다. 종전엔 그 오디오가 통째로 버려져
 * "첫말이 무음"이 됐다. 오디오를 원했는데(설정 ON + 언락) 준비만 늦은 경우에 한해 합류한다 —
 * 읽어주기 OFF·미언락의 텍스트 모드는 대상이 아니다(소리를 원치 않은 것).
 */
export function wantsLateAudioCatchUp(opts: {
  enabled: boolean;
  unlocked: boolean;
  audioUrlReady: boolean;
}): boolean {
  return opts.enabled && opts.unlocked && !opts.audioUrlReady;
}
