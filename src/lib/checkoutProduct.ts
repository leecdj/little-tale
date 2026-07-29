import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";
import { FALLBACK_AUTHOR_NAME } from "./paywallCopy.ts";
import { PERSONA_UI } from "./voicePersonas.ts";

/** 현재 판매: 디지털 동화책만 (실물 인쇄 없음) */
/**
 * 🔴 "첫 책/첫 동화책" 표현 금지 (2026-07-31 편집장 결정) — 두 번째 책을 만든 아이에게도
 * "첫 책"으로 표시돼 거짓이 된다. 제품은 재구매(다음 모험)를 유도하므로 순번을 주장하지
 * 않는다. `checkoutProduct.test.ts`가 이 불변식을 잠근다.
 */
export const DIGITAL_STORY_PRODUCT = {
  type: "digital" as const,
  name: "우리 아이의 동화책 (디지털)",
  // 🔴 설명 문구를 다시 넣게 되면 실제 제공물만 적는다 — 구 문구 "결제 후 이메일로 링크
  //    발송"은 발송 기능이 존재하지 않는 허위 표시였다(2026-07-29 마케팅 감사 F3).
  //    한 줄 설명(description)은 F8에서 수량화 가치 스택(CHECKOUT_VALUE_STACK)으로 대체돼 제거.
  price: 9900,
};

export type DigitalCheckoutProduct = typeof DIGITAL_STORY_PRODUCT;

/** UI 공용 가격 라벨 — 결제 게이트·리본이 같은 표기를 쓰는 단일 소스 */
export const DIGITAL_PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;

/**
 * 주문명·표기용 제목 정리 — 공백 정규화 + 길면 말줄임.
 * 상한 근거: Toss orderName 최대 100자. 제목을 30자로 자르면 접두·접미를 더해도
 * 여유 있게 상한 아래이고, 영수증 한 줄에서 안 깨진다.
 */
const MAX_TITLE_CHARS = 30;
function normalizeTitle(storyTitle?: string): string | null {
  const t = storyTitle?.trim().replace(/\s+/g, " ");
  if (!t) return null;
  return t.length > MAX_TITLE_CHARS ? `${t.slice(0, MAX_TITLE_CHARS - 1)}…` : t;
}

/** "어린 작가" 폴백·미입력을 실명과 구분 — paywallCopy와 같은 판정. */
function realAuthorName(authorName?: string): string | null {
  const name = authorName?.trim();
  return name && name !== FALLBACK_AUTHOR_NAME ? name : null;
}

/**
 * 결제 시트 **화면 표기** 상품명 (F8 — 2026-07-29 마케팅 감사) —
 * 일반명 "디지털 동화책" 대신 아이의 작품으로 부른다: "《제목》 — {이름} 작가의 동화책".
 * 폴백: 제목 없음 → "{이름} 작가의 동화책" / 이름 없음 → "우리 아이의 동화책" 프레임
 * / 둘 다 없음 → 기본 상품명.
 */
export function checkoutDisplayName(storyTitle?: string, authorName?: string): string {
  const title = normalizeTitle(storyTitle);
  const author = realAuthorName(authorName);
  if (!title && !author) return DIGITAL_STORY_PRODUCT.name;
  const suffix = author ? `${author} 작가의 동화책` : "우리 아이의 동화책";
  return title ? `《${title}》 — ${suffix}` : suffix;
}

/**
 * Toss **주문명(orderName)** — 결제창·영수증·결제사(토스페이먼츠) 기록에 남는 값.
 * ⚠️ 화면 표기와 달리 **아이 이름을 넣지 않는다**: 주문명은 제3자 결제 기록으로
 * 전파·보존되므로 아동 이름 포함은 불필요한 개인정보 제공이다(최소수집 원칙).
 * 제목(창작물 명칭)까지만 개인화한다.
 */
export function checkoutOrderName(storyTitle?: string): string {
  const title = normalizeTitle(storyTitle);
  return title ? `《${title}》 — 우리 아이의 동화책` : DIGITAL_STORY_PRODUCT.name;
}

/**
 * 가치 스택 (F8) — 결제가 여는 것 전부를 **수량**으로 말한다. 결제 시트가 소비.
 * 🔒 수량은 상수 참조만 — 상수가 바뀌면 문구가 따라온다(수량 복제 금지).
 * 🔴 실제 제공물만(F3 교훈). "5개 언어"는 넣지 않는다 — 언어는 책 생성 시 1개를
 *    고르는 구조라(StoryDetailsCard "완성된 책은 선택한 언어로") 이 결제가 5개
 *    언어를 제공하는 게 아니다. 넣으면 허위 표시가 된다.
 */
export const CHECKOUT_VALUE_STACK: readonly string[] = [
  `본문 ${STORYBOOK_PAGE_COUNT}페이지 + 삽화 ${STORYBOOK_PAGE_COUNT}장, 전체 공개`,
  `${PERSONA_UI.length}가지 목소리로 끝까지 읽어주기`,
  "PDF 다운로드",
  "내 책장 영구 저장 — 언제든 다시 읽기",
];

/** 페이월 게이트(책 안) 한 줄 압축형 — 게이트는 좁아서 스택 대신 이 줄을 쓴다. */
export const CHECKOUT_VALUE_LINE = `본문 ${STORYBOOK_PAGE_COUNT}페이지·삽화 ${STORYBOOK_PAGE_COUNT}장 · 목소리 ${PERSONA_UI.length}종 낭독 · PDF · 평생 소장`;
