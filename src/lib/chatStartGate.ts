/**
 * chatStartGate — 「챗을 시작하기 전에 오디오 제스처를 받아야 하는가」의 순수 판정.
 *
 * ## 왜 이 판정이 따로 있나 (2026-09-05)
 * 오디오 언락은 **모듈 변수**라 전체 페이지 로드로 사라진다(`audioUnlock.ts`). 그래서
 * 2026-07-31에 `ChatStartGate`(「톡! 눌러서 시작하기」)를 넣었고, 그 파일 주석이 없애려던
 * 증상을 그대로 적어 뒀다 — **"Q1만 무음, Q2부터 정상"**.
 *
 * 🔴 그런데 그 관문이 **「새 이야기」 분기에만** 걸려 있었다. `StoryStudio`의 첫 질문 effect는
 * 복원 두 갈래(`location.state.resumeStory` · 같은 엔트리 새로고침 자동복원)를 **언락 검사보다
 * 먼저** 처리하고 `return`했다. 그래서 복원 경로는 관문을 한 번도 못 만나고, 언락 없이 턴이
 * 시작돼 **글자로만** 지나갔다(`useBubbleSequencer`: `!isAudioUnlocked()` → `runTextOnly(0)`).
 *
 * 그 복원 경로가 지금은 흔한 길이다 — ADR-0053이 로그인을 챗 한복판(Q3)으로 옮겼고,
 * 소셜 로그인은 전면 리다이렉트라 돌아올 때 언락이 없다.
 *
 * ## 왜 순수 함수인가
 * 판정을 effect 안에 두면 **순서가 곧 계약**인데 그 순서를 테스트로 잡을 수가 없다.
 * 실제로 그 순서 하나가 뒤집혀 있어서 이 결함이 났다. 여기로 빼면 순서가 값이 되고,
 * `studioExitGuard.ts`가 이미 같은 이유로 같은 자리에 서 있다.
 */

export interface ChatStartInput {
  /** 오디오 언락이 살아 있는가(`isAudioUnlocked()`). 전체 페이지 로드로 사라진다. */
  audioUnlocked: boolean;
  /**
   * 이 마운트에서 **소리가 날 일이 남았는가** — 복원이든 새 이야기든.
   * 이미 시작했고 복원할 것도 없으면 관문을 띄울 이유가 없다(뒤늦게 화면을 덮는다).
   */
  hasTurnToStart: boolean;
}

/**
 * 시작 제스처를 받아야 하는가.
 *
 * 계약은 한 줄이다 — **소리가 날 일이 남았는데 언락이 없으면 받는다.**
 * 정상 경로(홈 「이야기 시작」 → SPA)는 그 탭에서 이미 언락되므로 **추가 마찰 0**이고,
 * 그것이 관문을 도입할 때의 전제였다(`ChatStartGate.tsx` 주석).
 */
export function shouldAskStartGesture(input: ChatStartInput): boolean {
  return input.hasTurnToStart && !input.audioUnlocked;
}
