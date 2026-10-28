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
 * 🔴 **[2026-10-14 정정] 「랜딩 가격 노출 0」은 낡은 사실이다.** 2026-10-07 에 그렇게 소등했지만
 *    그 뒤 **두 번 뒤집혔다** — ADR-0067(10-09)이 최종 CTA 에 가격을 올리고, 10-10 편집장 지시
 *    (「실제로 무료가 아닌데 «무료»만 있다」)가 시작 폼 밑 줄에 올렸다. 내가 그 낡은 주석을
 *    현행으로 믿고 C2 를 거부했다(검수 지적).
 *    ⚠️ 그 「세 곳」도 `HomePage`(= `/classic`) 기준이었다. **본 주소 `/` 의 가격 문구는
 *       `questCopy.ts`(가격 절 ko·en) · `QuestHome.tsx`(FAQ ko·en) 이고, 영어 랜딩은
 *       `EnglishLanding.tsx` 에 따로 있다.** 전수는 `landingPriceCopy.test.ts` 의 `LANDING_FILES`.
 * 🔴 «완성된 책 한 권»은 두 인도 모델(레거시 즉시인도 · 챗 페이월 Q4)에서 다 참이다 — 결제가 여는
 *    것은 어느 쪽이든 «그 책 전체»다. 「전체 공개」·「남은 이야기」 같은 시점 접미는 쓰지 않는다
 *    (그건 결제 시트의 몫, `checkoutProduct.ts`).
 * 🔴 «시작은 무료»는 Q1~Q4 무료 구간(ADR-0049)과 레거시(질문 전부 무료) 둘 다에서 참이다.
 */
export const PRICE_ARM = 'price';

export const isPriceArm = (arm: string): boolean => arm === PRICE_ARM;

/**
 * 최종 CTA 부제 첫 줄. 둘째 줄(「카드 등록 없이 바로 시작할 수 있어요.」)은 두 군이 같다.
 *
 * 🔴🔴 **[2026-10-14 검수 지적] 이 상수는 죽어 있다 — 소비처가 0건이다.**
 *
 * 실험이 꺼진(`experiments.ts` 소등 주석) 뒤 `HomePage` 가 **하드코딩으로 돌아갔다.**
 * `finalCtaLead`·`midCtaCaption`·`priceArm` 어느 것도 화면이 부르지 않는다. 즉 **이 값을
 * 고쳐도 아무 화면도 바뀌지 않는다.**
 *
 * 🔴 **그리고 `HomePage` 자체가 라이브가 아니다** — `/classic`(비교·복구용)이다. 본 주소 `/` 는
 *    `QuestHome` 이고 그 문구는 `questCopy.ts` 에 있다(`App.tsx` · 2026-10-11 편집장).
 *    나는 2026-10-14 에 **같은 실수를 두 번** 했다: ⑴죽은 상수를 고치고 ⑵라이브가 아닌 페이지를
 *    고치고, 두 번 다 「이게 라이브다」라고 보고했다. 둘 다 **어느 파일이 라이브인지 확인하지
 *    않은 것**이 원인이다. 그래서 자[尺]가 이제 `App.tsx` 의 `path="/"` 에서 스스로 찾는다
 *    (`landingPriceCopy.test.ts`).
 *
 * 값은 되돌렸다. 실제 문구는 **`questCopy.ts`(본 주소) · `EnglishLanding.tsx` · `HomePage.tsx`
 * (`/classic`)** 에서 고쳤다.
 *
 * ⚠️ **실험을 다시 켜기 전에 배선부터 복원해야 한다** — 지금 `active: true` 로 바꿔도 화면은
 *    두 군 모두 같은 하드코딩 문구를 보여 준다(= 결과가 아니라 소음). BACKLOG 에 등재했다.
 * ⚠️ `FINAL_CTA_LEAD_PRICE`(「시작은 무료, 완성된 책 한 권 …」)는 ADR-0068 아래서 첫 권에 거짓이었다가
 *    **ADR-0072(무료 한 권 은퇴, 2026-10-26)로 다시 참**이 됐다.
 */
export const FINAL_CTA_LEAD_CONTROL = '무료로 시작해보세요.';
export const FINAL_CTA_LEAD_PRICE = `시작은 무료, 완성된 책 한 권 ${DIGITAL_PRICE_LABEL}.`;

export const finalCtaLead = (arm: string): string =>
  isPriceArm(arm) ? FINAL_CTA_LEAD_PRICE : FINAL_CTA_LEAD_CONTROL;

/** 중간 CTA 아래 캡션 — price 군에만 선다(control은 `null` = 렌더 안 함). */
export const MID_CTA_CAPTION_PRICE = `이야기 만들기는 무료 · 완성된 책 한 권 ${DIGITAL_PRICE_LABEL}`;

export const midCtaCaption = (arm: string): string | null =>
  isPriceArm(arm) ? MID_CTA_CAPTION_PRICE : null;
