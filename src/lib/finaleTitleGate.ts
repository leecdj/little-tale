/**
 * 마무리 멘트 제목 팝업 게이트 — 순수 predicate (StoryStudio finale 배선의 두뇌).
 * 낭독 완료(narration)와 요약 완료(summary)가 둘 다여야 제목 선택 다이얼로그를 연다.
 * (2026-07-12 버그: 팝업이 summary fetch 완료에만 묶여 마무리 멘트 낭독 완료 전에 떠버림).
 * pending은 q10 finale 플로우에서만 true — 다른 버블 시퀀스 완료(onAllDone)가 다이얼로그를
 * 열지 않도록 하는 스코프 가드.
 *
 * [2026-08-01] `recallDone` 추가 — 조각 회상이 한 바퀴를 돌기 전엔 팝업을 열지 않는다.
 * 종전엔 요약이 빨리 오면 회상이 **1초 만에 팝업에 덮여** 사라졌다(CEO 실사용 관측).
 * 순서를 바꾸는 게 아니라 인과를 바꾼다 — 팝업이 회상을 끊는 대신, 회상이 팝업을 부른다.
 * ⚠️ 요약이 회상보다 느린 정상 경로에선 이 항이 이미 true라 **팝업이 늦어지지 않는다.**
 * 회상이 렌더되지 않는 경로(카드 0장·모션 감소)는 호출부가 이 값을 처음부터 true로 둔다
 * (`recallGateHoldMs === 0`) — 안 그러면 여정이 여기서 영구히 멈춘다.
 */
export function shouldOpenTitleDialog(opts: {
  pending: boolean;
  narrationDone: boolean;
  summaryDone: boolean;
  recallDone: boolean;
}): boolean {
  return opts.pending && opts.narrationDone && opts.summaryDone && opts.recallDone;
}
