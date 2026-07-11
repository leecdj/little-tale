/** 현재 판매: 디지털 동화책 PDF만 (실물 인쇄 없음) */
export const DIGITAL_STORY_PRODUCT = {
  type: "digital" as const,
  name: "디지털 동화책 (PDF)",
  description: "맞춤 삽화가 담긴 PDF — 결제 후 이메일로 링크 발송",
  price: 9900,
};

export type DigitalCheckoutProduct = typeof DIGITAL_STORY_PRODUCT;

/** UI 공용 가격 라벨 — 결제 게이트·리본이 같은 표기를 쓰는 단일 소스 */
export const DIGITAL_PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;
