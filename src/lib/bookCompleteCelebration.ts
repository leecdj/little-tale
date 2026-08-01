/**
 * [A] "책이 다 그려졌다"를 축하할지 판정 — 순수.
 *
 * 왜 필요한가: 컨페티·차임이 `handlePaymentSuccess`(결제 confirm)에서만 터졌는데, 16장 이미지
 * 생성은 **그 직후에** 시작된다. 축하가 클라이맥스가 아니라 **대기의 출발선**에 붙어 있었고,
 * 정작 마지막 삽화가 도착하는 순간에는 정적인 완독 카드 문구뿐이었다(감정 곡선 역전).
 *
 * 이 판정을 컴포넌트 밖으로 뺀 이유는 규칙이 "언제 축하하나"가 아니라 **"언제 축하하지 않나"**
 * 이기 때문이다. 아래 3개의 안 하는 경우가 전부 사고 후보다:
 *
 * 1. **완성된 책을 다시 열 때** — 매 열람마다 컨페티가 터지면 축하가 아니라 소음이고,
 *    재열람은 아무 일도 일어나지 않은 시점이다. 그래서 첫 관측값(`prev === null`)은
 *    **기준선으로만** 삼는다. 이게 빠지면 책장에서 완성본을 열 때마다 터진다.
 * 2. **이미 완성이던 상태의 재렌더** — 전환이 아니다.
 * 3. **미결제** — 무료 구간은 4장이 끝이라 "다 그려졌다"가 성립하지 않는다.
 */
export function shouldCelebrateBookComplete(input: {
  /** 직전에 관측한 완성 삽화 수. 이 세션에서 아직 관측 전이면 null(= 기준선) */
  prevImagesDone: number | null;
  /** 지금 완성된 삽화 수 */
  imagesDone: number;
  /** 완성 기준 — STORYBOOK_PAGE_COUNT */
  totalPages: number;
  hasPaidDigital: boolean;
}): boolean {
  const { prevImagesDone, imagesDone, totalPages, hasPaidDigital } = input;
  if (!hasPaidDigital) return false;
  if (totalPages <= 0) return false;
  if (prevImagesDone === null) return false;        // 첫 관측 = 기준선(재열람 포함)
  if (prevImagesDone >= totalPages) return false;   // 이미 완성이던 상태 — 전환이 아니다
  return imagesDone >= totalPages;
}
