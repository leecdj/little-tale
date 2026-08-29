/**
 * 버블 시퀀서 **재시작 판정** — 한 곳에서만 답한다.
 *
 * [번쩍임 2026-08-29] 원래 이 판정은 `useEffect([sayBubbles])` 안에만 있었고, 그 effect가
 * 카드 게이트(`choicesReady`)를 닫는 유일한 주인이었다. passive effect는 **페인트 뒤**에
 * 돌기 때문에, 다음 질문이 도착한 커밋은
 *   `isLoading=false` + `branchHintOptions=새 카드 2장` + `choicesReady=true(직전 턴 잔상)`
 * 를 한꺼번에 갖게 된다 → **다음 턴 카드가 1~2프레임 그려졌다 사라진다**. 카드는 채팅
 * 스크롤 영역 밖(하단 고정)이라 그 두 프레임 동안 채팅 영역 높이가 통째로 줄었다 돌아오고,
 * 아이 눈에는 대화가 «번쩍»하며 끊긴다(실측: 모바일 6× 스로틀에서 58ms/2프레임).
 *
 * 그래서 게이트를 닫는 일은 버블을 갈아끼우는 **그 커밋**(`applySayBubbles`)으로 옮겼다.
 * 다만 닫는 조건은 effect가 시퀀서를 **다시 돌리는 조건과 글자 그대로 같아야** 한다 —
 * 안 그러면 시퀀서가 안 돌아 `onAllDone`이 영영 안 오고, 게이트가 닫힌 채 굳어
 * 아이에게 탭할 것이 하나도 남지 않는다(선택지 카드가 유일한 입력 수단). 이 함수가
 * 그 «같아야 한다»를 강제하는 단일 원본이다.
 */
export function sameBubbleList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((text, i) => text === b[i]);
}

export function bubbleSequenceRestarts(opts: {
  /** companion 챗 flag. OFF면 시퀀서 자체가 없다(effect 첫 줄과 동일). */
  companionOn: boolean;
  /** 새로 세팅되는 버블 묶음. */
  next: readonly string[];
  /** 시퀀서가 지금 물고 있는 버블 묶음. */
  playing: readonly string[];
}): boolean {
  const { companionOn, next, playing } = opts;
  if (!companionOn) return false;
  // 빈 배열 = 버블 없는 턴(OFF 경로·카드 탭 직후). 시퀀서는 안 돌고, 게이트는 호출부가 연다.
  if (next.length === 0) return false;
  // 내용이 같으면 effect가 조기 return → 재생도 onAllDone도 없다. 이때 닫으면 영영 안 열린다.
  return !sameBubbleList(next, playing);
}
