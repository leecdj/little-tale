/**
 * studioExitGuard.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 뒤로가기 이탈 확인 필요 여부 — 4-6세 오탭 1회로 세션이 통째로 닫히는 것 방지.
 * 답변이 하나라도 있으면(=잃을 진행이 있으면) 확인을 거친다.
 */
export function shouldGuardStudioExit(answeredCount: number): boolean {
  return Number.isFinite(answeredCount) && answeredCount >= 1;
}

/**
 * [S20 배치2 · 감사 P2 "뒤로가기 가드 부재"] **브라우저 제스처** 인터셉트 판정.
 *
 * 앱 안 ← 버튼은 이미 shouldGuardStudioExit로 확인을 거치는데, `popstate`/`beforeunload`
 * 핸들러가 0건이라 **스와이프백 한 번이면 그대로 챗이 닫혔다**. 자동저장은 되지만
 * 4~8세는 화면 가장자리를 자주 스치고, 아이 입장에선 만들던 이야기가 사라진 것이다.
 *
 * 다른 오버레이(게임·결제 시트 등)가 떠 있으면 막지 않는다 — 그 화면의 뒤로가기는
 * "오버레이 닫기"가 자연스러운 기대이고, 여기서 가로채면 이중 가드가 된다.
 */
export function shouldInterceptBrowserBack(opts: {
  answeredCount: number;
  overlayActive: boolean;
}): boolean {
  if (opts.overlayActive) return false;
  return shouldGuardStudioExit(opts.answeredCount);
}
