/**
 * stageRevealDim.ts — 「불이 꺼진다」의 판정 한 곳 (편집장 확정 1-가, 2026-10-01).
 *
 * ## 왜 함수로 빼나
 * 암전은 **두 파일이 동시에 믿어야** 성립한다:
 *  - `StoryStudio` 가 무대 전체를 덮는 어둠을 깐다(보드·카드·밀리·배경을 가리려면 그 트리여야 한다).
 *  - `StudioChatLog` 가 그 어둠 **위에** 편지를 띄운다(`liftParcel`).
 *
 * 두 곳이 조건을 따로 적으면 어긋나는 모양이 둘 다 최악이다:
 *  - 어둠만 켜지고 편지가 안 뜨면 → **까만 화면**에 아무것도 없다.
 *  - 편지만 뜨고 어둠이 안 켜지면 → 고친 적 없는 지금 화면 그대로다(결함이 살아 돌아온다).
 * 그래서 판정은 이 함수 하나이고, 두 호출부가 같은 값을 먹는다.
 *
 * ## 🔴 플래그가 꺼져 있으면 아무 일도 없다
 * `stageOn` 은 「무대 모드 **그리고** 살아 있는 무대 플래그」가 이미 접힌 값이다.
 * 꺼진 판에서는 이 함수가 언제나 false 라 어둠이 DOM 에 아예 안 들어간다(절대룰 #6).
 */

export interface StageRevealDimInput {
  /** 무대 모드이고 「살아 있는 무대」가 켜져 있는가 — 호출부에서 이미 접어서 넘긴다. */
  stageOn: boolean;
  /**
   * 결제 패널(`ChatPaywall`)이 떠 있는가 — 편집장 2026-10-05:
   * 「결제창 나올 땐 편지 나올 때처럼 뒤에 흐림처리 동일한 거 넣자」.
   *
   * 🔴 리빌과 **같은 어둠**을 쓴다. 다른 어둠을 하나 더 만들면 둘이 어긋나고, 아이 눈에는
   *    「무대가 조용해지는 순간」이 두 종류가 된다. 판정만 여기서 합치고 그림은 하나다.
   */
  paywallOpen?: boolean;
  /**
   * 아직 **소비되지 않은** 주인공 리빌이 있는가(`storyResume.hasUnconsumedCharacterReveal`).
   * 🔴 「마지막 메시지가 편지인가」가 아니다 — 재시도 안내가 뒤에 붙는 경로가 있어
   *    그렇게 보면 편지가 살아 있는데 어둠이 걷힌다.
   */
  hasUnconsumedReveal: boolean;
}

/**
 * 지금 무대의 불을 꺼야 하는가.
 *
 * 🔴 두 자리가 같은 어둠을 쓴다: **편지(리빌)** 와 **결제 패널**. 둘 다 「무대를 멈추고
 *    한 가지만 보게 하는」 순간이다(편집장 2026-10-05).
 */
export function stageLightsDown({
  stageOn,
  hasUnconsumedReveal,
  paywallOpen = false,
}: StageRevealDimInput): boolean {
  return stageOn && (hasUnconsumedReveal || paywallOpen);
}
