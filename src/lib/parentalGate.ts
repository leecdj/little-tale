/**
 * parentalGate.ts — 어른 확인(길게 누르기) 순수 로직 (node:test 가능).
 *
 * 결제 시트 앞의 아동 오결제 방지 장치(감사 P0-3). 4~8세 앱의 관례적 게이트인
 * "꾹 누르기"를 쓴다 — 어린 아동의 우발 탭은 막고 어른에게는 3초 미만의 마찰.
 * 완전한 차단 장치가 아니라 억지력이다(앱스토어 parental gate 관례 수준).
 * 계정 생성 경로(이메일+비밀번호 4필드 타이핑)는 그 자체가 어른 확인을 겸하므로
 * 이 게이트는 로그인-재방문 유저의 원탭 결제 경로에만 선다.
 */
export const PARENTAL_HOLD_MS = 2000;

/** 홀드 진행률 0~1. 시작 전(startedAt=null)이면 0, 완료 후엔 1로 클램프. */
export function holdProgress(startedAt: number | null, now: number): number {
  if (startedAt === null) return 0;
  const p = (now - startedAt) / PARENTAL_HOLD_MS;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/** 홀드 완료 여부 — 손을 떼기 전 PARENTAL_HOLD_MS를 채웠는가. */
export function isHoldComplete(startedAt: number | null, now: number): boolean {
  return startedAt !== null && now - startedAt >= PARENTAL_HOLD_MS;
}
