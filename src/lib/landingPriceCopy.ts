import { DIGITAL_PRICE_LABEL } from './checkoutProduct.ts';

/**
 * 랜딩 가격 실험(`LANDING_PRICE_EXPERIMENT_ID`)의 **두 군이 다른 문구** — 편집장 결정 1-A (2026-09-17).
 *
 * 다른 자리는 정확히 둘이다. 히어로는 두 군 모두 손대지 않는다(실험 주석 참조).
 *  ① 최종 CTA 부제(`HomePage` FINAL CTA `<p>`) — 현행 「무료로 시작해보세요.」가 「시작은 무료,
 *     완성된 책 한 권 ₩9,900.」이 된다. 둘째 줄(「카드 등록 없이 …」)은 같다.
 *  ② 중간 CTA(«왜 Little Tale» 아래 outline 버튼) **아래 캡션 한 줄** — control엔 없다.
 *
 * 🔴 가격은 `DIGITAL_PRICE_LABEL` 하나에서만 온다(FAQ·결제 시트와 같은 소스). 숫자를 여기 적지 않는다.
 * 🔴 «완성된 책 한 권»은 두 인도 모델(레거시 즉시인도 · 챗 페이월 Q4)에서 다 참이다 — 결제가 여는
 *    것은 어느 쪽이든 «그 책 전체»다. 「전체 공개」·「남은 이야기」 같은 시점 접미는 쓰지 않는다
 *    (그건 결제 시트의 몫, `checkoutProduct.ts`).
 * 🔴 «시작은 무료»는 Q1~Q4 무료 구간(ADR-0049)과 레거시(질문 전부 무료) 둘 다에서 참이다.
 */
export const PRICE_ARM = 'price';

export const isPriceArm = (arm: string): boolean => arm === PRICE_ARM;

/** 최종 CTA 부제 첫 줄. 둘째 줄(「카드 등록 없이 바로 시작할 수 있어요.」)은 두 군이 같다. */
export const FINAL_CTA_LEAD_CONTROL = '무료로 시작해보세요.';
export const FINAL_CTA_LEAD_PRICE = `시작은 무료, 완성된 책 한 권 ${DIGITAL_PRICE_LABEL}.`;

export const finalCtaLead = (arm: string): string =>
  isPriceArm(arm) ? FINAL_CTA_LEAD_PRICE : FINAL_CTA_LEAD_CONTROL;

/** 중간 CTA 아래 캡션 — price 군에만 선다(control은 `null` = 렌더 안 함). */
export const MID_CTA_CAPTION_PRICE = `이야기 만들기는 무료 · 완성된 책 한 권 ${DIGITAL_PRICE_LABEL}`;

export const midCtaCaption = (arm: string): string | null =>
  isPriceArm(arm) ? MID_CTA_CAPTION_PRICE : null;
