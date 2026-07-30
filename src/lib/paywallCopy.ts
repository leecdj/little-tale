/**
 * 페이월 전환 UI 카피·파생값 — UI/페이월 레이어 전용.
 * ⚠️ 경계(확정 설계 2026-07-11): "작가님" 호명 문구는 북 세계 규칙상 책 본문에 유입 금지
 * (책 페이지엔 아이 미등장). 이 모듈은 결제 게이트 UI에서만 import한다.
 */

/** 작가명 미입력 폴백의 단일 소스 — PreviewStory(resolveAuthorName·초기 state)가 import해 사용 */
export const FALLBACK_AUTHOR_NAME = "어린 작가";

/**
 * 결제 CTA 동작 문구의 **단일 소스**. 가격은 붙이는 쪽에서 `DIGITAL_PRICE_LABEL`로 이어 붙인다.
 *
 * 🔴 [MON-P0-001] 왜 상수로 뽑았나 — 페이월 CTA가 **두 곳**에 있었고(잠금 지면 패널 +
 * 이미지 진행바 옆 해제 버튼), 화자 교체 때 한 곳만 고쳐 문구가 갈라졌다(라이브 실측으로 발견).
 * 두 버튼은 같은 결제를 열므로 문구가 달라질 이유가 없다.
 *
 * ⚠️ "끝까지 읽어주기"로 되돌리지 말 것 — 부모가 읽어준다는 뜻으로도, **아이가 조르는
 * 말로도** 읽힌다. 결제 시트 타이틀(PreviewStory "전체 동화책 받기")과 같은 말을 쓴다.
 * (`checkoutProduct.ts`의 가치 스택 "N가지 목소리로 끝까지 읽어주기"는 **기능 설명**이라 별개다.)
 */
export const PAYWALL_CTA_ACTION = "전체 동화책 받기";

/** 말풍선 호칭: "{이름} 작가님". 이름이 없거나 폴백이면 "우리 작가님"("어린 작가 작가님" 방지). */
export function paywallAuthorLabel(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return "우리 작가님";
  return `${name} 작가님`;
}

/** 표지 바이라인: "{이름} 작가". 폴백이면 "어린 작가"만 ("어린 작가 작가" 방지). */
export function coverByline(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return FALLBACK_AUTHOR_NAME;
  return `${name} 작가`;
}

/**
 * 부모 프레임 subcopy 앞부분: "{이름}의 책". 폴백이면 "우리 아이의 책".
 * 🔴 "첫 책" 금지 — 두 번째 책에도 표시돼 거짓이 된다(2026-07-31 편집장 결정).
 */
export function paywallParentFrame(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return "우리 아이의 책";
  return `${name}의 책`;
}

/** 잠긴 페이지 번호 목록(무료 다음 장부터 끝까지) — 블러 썸네일 그리드용. 경계값은 빈 배열. */
export function lockedPageNumbers(freePages: number, totalPages: number): number[] {
  if (!Number.isFinite(freePages) || !Number.isFinite(totalPages)) return [];
  const start = Math.max(0, Math.floor(freePages)) + 1;
  const end = Math.floor(totalPages);
  if (end < start) return [];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
