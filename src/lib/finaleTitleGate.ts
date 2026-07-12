/**
 * 마무리 멘트 제목 팝업 게이트 — 순수 predicate (StoryStudio finale 배선의 두뇌).
 * 낭독 완료(narration)와 요약 완료(summary)가 둘 다여야 제목 선택 다이얼로그를 연다.
 * (2026-07-12 버그: 팝업이 summary fetch 완료에만 묶여 마무리 멘트 낭독 완료 전에 떠버림).
 * pending은 q10 finale 플로우에서만 true — 다른 버블 시퀀스 완료(onAllDone)가 다이얼로그를
 * 열지 않도록 하는 스코프 가드.
 */
export function shouldOpenTitleDialog(opts: {
  pending: boolean;
  narrationDone: boolean;
  summaryDone: boolean;
}): boolean {
  return opts.pending && opts.narrationDone && opts.summaryDone;
}
