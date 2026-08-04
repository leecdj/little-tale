/**
 * 부록 접근·성장 판정 — **순수**.
 *
 * ⚠️ 본문 페이지 수를 **인자로** 받는다. 상수를 읽으면 본문 15p 전환에서 깨진다(스펙 S11).
 */

/** 무료로 여는 슬롯(스펙 D8) — 완주의 쾌감을 한 번 온전히 준다. */
export const FREE_APPENDIX_SLOT = 1;

export function isSlotUnlocked(slot: number, hasPaid: boolean): boolean {
  return hasPaid || slot === FREE_APPENDIX_SLOT;
}

/**
 * 무대 성장 단계(1~5) — **아이가 푼 슬롯 수 + 1**.
 *
 * 슬롯 번호를 쓰면 **페이지만 넘겨도 자란다**(2c까지의 동작). 그러면 "무대가 곧 진행 표시"
 * (스펙 §4.1)라는 말이 거짓이 된다 — 아무것도 안 한 아이의 무대가 다 자라 있다.
 */
export function stageGrowth(solvedSlots: readonly number[]): number {
  const n = new Set(solvedSlots).size;
  return Math.min(5, Math.max(1, n + 1));
}

/** 부록이 시작되는 스토리 페이지. */
export function appendixEntryPage(storyPageCount: number): number {
  return storyPageCount + 1;
}
