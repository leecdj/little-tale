/**
 * 채팅 하단 전역 로딩 인디케이터("..." 점 3개) 노출 여부 — 순수 predicate.
 *
 * 버블 시퀀서가 마지막 AI 메시지를 순차 공개하는 동안(reveal 대기 인디케이터 #1이 이미 표시됨)에는
 * 전역 로딩 인디케이터(#2)를 숨긴다. 안 그러면 피날레(q10)에서 요약 fetch(isLoading)와
 * 마무리 멘트 버블 대기가 겹쳐 "..."이 두 개 뜬다(2026-07-22 버그: "2개 나왔다가 1개로 합쳐짐").
 *
 * Q1~Q9는 로딩 중 sayBubbles가 비어 있어(=bubbleRevealActive false) 기존과 동일하게 #2가 뜬다.
 */
export function shouldShowChatLoadingIndicator(opts: {
  isLoading: boolean;
  bubbleRevealActive: boolean;
}): boolean {
  return opts.isLoading && !opts.bubbleRevealActive;
}
