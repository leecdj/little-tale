/**
 * previewAdvance — 그림이 열린 뒤 **다음 질문을 여는 문** (ADR-0037)
 *
 * ## 왜 별도 모듈인가
 * "계속 이야기하기" 버튼을 없앤 대가로, 이 자리에는 **아이가 갇힐 수 있는 상태**가 생겼다.
 * 낭독이 끝나야 넘어가는데 소리가 안 나는 아이(읽어주기 OFF·TTS 실패·오디오 잠김)에게는
 * 끝이 오지 않기 때문이다. 그 불변식 — **어떤 경로로도 반드시 다음으로 간다** — 은 화면을
 * 봐야만 확인되는 종류라 조용히 깨진다. 그래서 타이머와 재생을 주입받는 순수 오케스트레이션으로
 * 떼어내 테스트가 네 경로를 **실제로 실행**하게 한다(`previewAdvance.test.ts`).
 *
 * StoryStudio는 이 함수에 실제 `window.setTimeout`과 `playTeaserNarration`을 물려주는
 * 얇은 배선만 남는다. 시간 상수는 `previewLetterTiming.ts`가 단일 소스다.
 */
import { createBubbleGate } from "./bubbleScheduler.ts";

export interface PreviewAdvanceDeps {
  /**
   * 티저 낭독 재생. **재생을 시작했으면 true** — false면 끝을 알릴 소리가 없다는 뜻이라
   * 읽기 시간 폴백으로 갈아탄다. 시작했다면 끝날 때 `onEnded`를 부른다.
   */
  playNarration: (onEnded: () => void) => Promise<boolean>;
  /** 소리가 없을 때 산문 앞에 머무는 시간 (`teaserReadMs`). */
  readMs: number;
  /** 낭독이 시작됐는데 끝을 못 알릴 때의 상한 (`TEASER_STALL_CAP_MS`). */
  stallCapMs: number;
  setTimer: (fn: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
  /** 다음 질문 배달. 멱등 게이트 뒤에 있으므로 **최대 1회** 불린다. */
  onAdvance: () => void;
}

export interface PreviewAdvanceHandle {
  /**
   * 읽기 시간 폴백으로 갈아탄다 — 낭독이 **외부에서 끊겼을 때**(읽어주기 OFF) 부른다.
   * 안 부르면 `ended`가 영영 안 와서 상한(30s)까지 카드가 멈춘다.
   */
  armReading: () => void;
  /** 모든 타이머 해제 + 이후 신호 무시. 언마운트·다음 턴·재무장에서 부른다. */
  cancel: () => void;
}

export function startPreviewAdvance(deps: PreviewAdvanceDeps): PreviewAdvanceHandle {
  const timers: number[] = [];
  let cancelled = false;

  const cancel = () => {
    cancelled = true;
    timers.forEach(deps.clearTimer);
    timers.length = 0;
  };

  // 멱등 — 세 신호 중 **가장 먼저 오는 것**이 이기고 배달은 1회다(버블 시퀀서와 같은 계약).
  const gate = createBubbleGate(() => {
    if (cancelled) return; // 해제 후 뒤늦게 도착한 신호 — 유령 질문 방지
    cancel();
    deps.onAdvance();
  });

  const armReading = () => {
    if (cancelled) return;
    timers.push(deps.setTimer(() => gate.receive("timerFired"), deps.readMs));
  };

  // 낭독이 시작됐더라도 `ended`가 유실될 수 있다(브라우저 stall·백그라운드 탭).
  // 이 상한이 그때의 유일한 탈출구다 — 정상 경로에서는 도달하지 않는다.
  timers.push(deps.setTimer(() => gate.receive("timerFired"), deps.stallCapMs));

  void deps
    .playNarration(() => gate.receive("audioEnded"))
    .then((started) => {
      // `started`를 안 보고 무조건 걸면 낭독을 문장 중간에 끊고 다음 질문이 밀고 들어온다(두 목소리).
      if (!started) armReading();
    })
    .catch(() => armReading()); // 재생 경로가 던져도 아이는 갇히지 않는다

  return { armReading, cancel };
}
