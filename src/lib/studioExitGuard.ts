/**
 * studioExitGuard.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 뒤로가기 이탈 확인 필요 여부 — 4-6세 오탭 1회로 세션이 통째로 닫히는 것 방지.
 * 답변이 하나라도 있으면(=잃을 진행이 있으면) 확인을 거친다.
 */
export function shouldGuardStudioExit(answeredCount: number): boolean {
  return Number.isFinite(answeredCount) && answeredCount >= 1;
}
