/**
 * 결제 게이트 순수 로직 — Edge 함수(confirm-payment·generate-images)가 공유.
 * IO 없음 → node --test로 단위 검증 가능(회귀 방지).
 */

/**
 * ⚠️ 클라 `src/lib/storyConstants.ts`의 FREE_PREVIEW_PAGES와 값 일치해야 함.
 * 무료로 삽화를 노출하는 본문 페이지 수(표지 = 페이지 이미지 겸용). 이 수 이하 = 무료 퍼널(무검증).
 *
 * ⚠️ 값을 올릴 때 배포 순서 주의 — 이 파일(서버)을 **프론트보다 먼저** 배포할 것.
 * 프론트가 더 큰 값인데 서버가 옛 값이면 그 구간 이미지가 402로 막혀 무료 퍼널이 깨진다
 * (반대 순서는 서버가 더 관대할 뿐이라 무해).
 */
export const FREE_PREVIEW_PAGES = 3;  // 5 → **3** (2026-10-09 편집장 «5장은 이야기 절반을 준다 — 표지+3장 보고 4쪽에서 잠금», 무료 원가 ~350→~250원) · 4 → 3 (2026-08-04) → **5** (2026-10-09 편집장 «부모 1분 모드(A)는 그림 5장 무료 뒤 잠금» — 챗 결제벽(B) 사용자는 미결제로 책 화면에 못 오므로 A에만 닿는다). ⚠️ 서버(paymentGate)를 먼저 배포.

/**
 * 이 이미지 요청이 서버측 결제 확인을 필요로 하는가.
 * - cover / 초상은 type!=='page' → 항상 무료(false).
 * - page 중 무료 미리보기 구간(pageNumber <= freePreviewPages)은 무료(false).
 * - 그 외 유료 페이지(pageNumber > freePreviewPages)만 게이트(true).
 * 절대룰 #6(무료/유료 양쪽) — 무료 퍼널은 절대 막지 않는다.
 */
export function requiresPaidGate(
  type: unknown,
  pageNumber: unknown,
  freePreviewPages: number = FREE_PREVIEW_PAGES,
): boolean {
  if (type !== "page") return false;
  const n = typeof pageNumber === "number" ? pageNumber : Number(pageNumber);
  // [보안 2026-07-28 P1-2] fail-**closed**. 이전에는 판정 불가 시 `false`(무료 취급)였는데,
  // `pageNumber:"7x"` 한 줄로 유료 페이지 삽화를 결제 없이 받을 수 있었다.
  // 구 fail-open 사유였던 "초상 등 오탐 방지"는 바로 위 `type !== "page"`가 이미 거른다 —
  // 즉 여기 도달했다는 건 호출자가 스스로 '페이지 이미지'라고 선언했다는 뜻이므로,
  // 번호가 불명이면 무료로 통과시킬 근거가 없다.
  if (!Number.isInteger(n)) return true;
  return n > freePreviewPages;
}

/**
 * Toss 실검증을 건너뛰고 mock 승인할지 여부.
 * TOSS_SECRET_KEY가 없으면(현 단계) mock 승인 — 클라 주장(소유권)만 믿는다.
 * ⚠️ 진짜 결제 강제는 TOSS_SECRET_KEY 주입 + /v1/payments/confirm 활성화 시 완성된다.
 */
export function shouldMockApprove(tossSecretKey: string | undefined | null): boolean {
  return !tossSecretKey || tossSecretKey.trim().length === 0;
}
