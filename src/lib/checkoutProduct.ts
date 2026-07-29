import { STORYBOOK_PAGE_COUNT } from "./storyConstants";

/** 현재 판매: 디지털 동화책만 (실물 인쇄 없음) */
export const DIGITAL_STORY_PRODUCT = {
  type: "digital" as const,
  name: "우리 아이의 첫 동화책 (디지털)",
  // 🔴 실제 제공물만 적는다 — 구 문구 "결제 후 이메일로 링크 발송"은 발송 기능이
  //    존재하지 않는 허위 표시였다(2026-07-29 마케팅 감사 F3). 이메일 발송을 구현하기
  //    전까지 이 설명에 다시 넣지 않는다. 페이지 수는 상수 참조(수량 복제 금지).
  description: `전체 ${STORYBOOK_PAGE_COUNT}페이지 삽화 동화책 — 결제 즉시 열람 · 내 책장 영구 저장 · PDF 다운로드`,
  price: 9900,
};

export type DigitalCheckoutProduct = typeof DIGITAL_STORY_PRODUCT;

/** UI 공용 가격 라벨 — 결제 게이트·리본이 같은 표기를 쓰는 단일 소스 */
export const DIGITAL_PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;
