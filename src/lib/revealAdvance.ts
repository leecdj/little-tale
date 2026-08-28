/**
 * revealAdvance — 주인공이 열린 뒤 **다음 질문을 여는 문** (ADR-0037 → ADR-0045)
 *
 * ## 왜 별도 모듈인가
 * "계속 이야기하기" 버튼을 없앤 대가로, 이 자리에는 **아이가 갇힐 수 있는 상태**가 생겼다.
 * 카드에 버튼이 없으므로, 문을 여는 신호가 한 번이라도 유실되면 이야기가 거기서 끝난다.
 * 그 불변식 — **어떤 경로로도 반드시 다음으로 간다** — 은 화면을 봐야만 확인되는 종류라
 * 조용히 깨진다. 그래서 타이머를 주입받는 순수 오케스트레이션으로 떼어내
 * 테스트가 경로를 **실제로 실행**하게 한다(`revealAdvance.test.ts`).
 *
 * ## 왜 신호가 하나로 줄었나 (ADR-0045)
 * 티저 시절엔 셋이었다 — 낭독 끝 · 읽기 시간 · stall 상한. 그림 아래에 **읽어줄 산문**이
 * 있었기 때문이다(소리가 나는 아이와 안 나는 아이가 같은 자리에서 다른 속도를 겪지 않게 하려면
 * 두 대역이 필요했다). 리빌에는 읽을 것이 없다 — 얼굴과 이름뿐이고, 편지 문구 낭독은 공개
 * **전에** 이미 끝나 있다(`REVEAL_NARRATION_EXTRA_CAP_MS`가 그것까지 기다린다).
 * 그래서 남는 신호는 **보는 시간** 하나이고, 그 하나는 소리 여부와 무관하게 언제나 온다.
 *
 * 신호가 줄어도 불변식은 그대로다 — 보장은 타이머 개수가 아니라 **멱등 게이트 + cancel**이 준다.
 *
 * StoryStudio는 이 함수에 실제 `window.setTimeout`을 물려주는 얇은 배선만 남는다.
 * 시간 상수는 `revealLetterTiming.ts`가 단일 소스다.
 */
import { createBubbleGate } from "./bubbleScheduler.ts";

export interface RevealAdvanceDeps {
  /** 얼굴을 보는 시간 (`REVEAL_LOOK_MS`). 이 시간이 지나면 다음 질문이 온다. */
  lookMs: number;
  setTimer: (fn: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
  /** 다음 질문 배달. 멱등 게이트 뒤에 있으므로 **최대 1회** 불린다. */
  onAdvance: () => void;
}

export interface RevealAdvanceHandle {
  /** 타이머 해제 + 이후 신호 무시. 언마운트·다음 턴·재무장에서 부른다. */
  cancel: () => void;
}

export function startRevealAdvance(deps: RevealAdvanceDeps): RevealAdvanceHandle {
  const timers: number[] = [];
  let cancelled = false;

  const cancel = () => {
    cancelled = true;
    timers.forEach(deps.clearTimer);
    timers.length = 0;
  };

  // 멱등 — 재무장·중복 신호가 있어도 배달은 1회다(버블 시퀀서와 같은 계약).
  const gate = createBubbleGate(() => {
    if (cancelled) return; // 해제 후 뒤늦게 도착한 신호 — 유령 질문 방지
    cancel();
    deps.onAdvance();
  });

  timers.push(deps.setTimer(() => gate.receive("timerFired"), deps.lookMs));

  return { cancel };
}
