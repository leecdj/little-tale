/**
 * bookTalkFlag — 책 뒤 4장 「낱말놀이 2 → 토론 2」의 단일 스위치.
 * 🔴 OFF면 종전 부록 4슬롯과 **완전히 같아야 한다**. 기본 OFF.
 * 판정 어휘는 livingStageFlag·companionFlag와 같다(on/true/1).
 */
export const parseBookTalkFlag = (raw: unknown): boolean =>
  ["on", "true", "1"].includes(String(raw ?? "").trim().toLowerCase());

export const isBookTalkEnabled = (): boolean => parseBookTalkFlag(import.meta.env?.VITE_BOOK_TALK);
