/**
 * 마무리 멘트 제목 팝업 게이트 — 순수 predicate (StoryStudio finale 배선의 두뇌).
 * 낭독 완료(narration)와 요약 완료(summary)가 둘 다여야 제목 선택 다이얼로그를 연다.
 * (2026-07-12 버그: 팝업이 summary fetch 완료에만 묶여 마무리 멘트 낭독 완료 전에 떠버림).
 * pending은 q10 finale 플로우에서만 true — 다른 버블 시퀀스 완료(onAllDone)가 다이얼로그를
 * 열지 않도록 하는 스코프 가드.
 *
 * [2026-08-02] `recallDone` 항 제거 — 조각 회상(S9)이 챗에서 빠졌다(편집장 결정: 같은
 * 연출이 챗·책 두 번 나오면 신선함이 죽는다). 요약·제목은 결정론 저작으로 프로덕션
 * 0.8~1.6초 즉답이라(실측 2회) 회상이 채울 대기가 없고, 오히려 회상 한 바퀴(7.8초)가
 * 팝업을 잡아두는 유일한 항이었다. 조각 연출은 미리보기 이미지 대기(조각 극장)로 이사.
 * 정상 경로의 팝업 시점 = 낭독이 끝나는 순간(요약은 낭독 중에 이미 도착해 있다).
 */
export function shouldOpenTitleDialog(opts: {
  pending: boolean;
  narrationDone: boolean;
  summaryDone: boolean;
}): boolean {
  return opts.pending && opts.narrationDone && opts.summaryDone;
}
