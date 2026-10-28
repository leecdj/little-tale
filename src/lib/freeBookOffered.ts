/**
 * freeBookOffered — 「계정당 한 권 끝까지 무료」(ADR-0068)를 **화면이 말하는가**의 단일 스위치.
 *
 * 🪦 **[2026-10-26 · ADR-0072] `false` — 무료 한 권은 은퇴했다.** 편집장 결정: 무료 첫 권 대신 낮은 값(₩6,900).
 *
 * 🔴 **이 스위치는 «말하지 않기»다. 권위는 서버다** — `supabase/functions/_shared/pricing.ts` 의
 *    `FREE_BOOK_GRANTS_OPEN` 이 `claim-free-book` 에서 새 발급을 410 으로 끊는다. 둘은 **한 쌍**이라
 *    한쪽만 켜면 「무료라고 말했는데 410」 또는 「발급은 되는데 아무도 모름」이 된다.
 *
 * 꺼져 있으면:
 *   · `useFreeBookOffer` 가 서버를 부르지 않고 `FREE_BOOK_RETIRED_OFFER`(답이 온 「자격 없음」)를 준다
 *   · `landingPriceFace` 는 늘 `paid`(「필요할 때 한 권씩」), `landingCtaFace` 는 늘 `neutral`
 *   · 결제 시트·챗 결제벽·잠긴 미리보기가 **낙관적 무료 약속**(비로그인 버튼)을 하지 않는다
 *
 * ⚠️ import 가 없는 순수 모듈이다 — `node --test` 가 직접 읽는다(`freeBook.ts` 는 supabase 를 들고 있어 못 읽는다).
 */
export const FREE_BOOK_OFFERED = false;

/** 은퇴 이유 — 서버 `claim-free-book` 조회 응답의 `reason` 과 같은 낱말. `already_granted`·`has_paid_book` 과 섞지 않는다(계측이 그 둘을 센다). */
export const FREE_BOOK_RETIRED_REASON = 'retired';

/**
 * 스위치가 꺼졌을 때 훅이 돌려주는 답 — **「모른다」가 아니라 「답이 왔고, 자격 없음」이다.**
 * `'unavailable'`(모른다)로 접으면 결제 시트가 「무료 자격을 몰라서」 복귀 자동 결제를 멈추고(`CheckoutSheet` ⑵),
 * 랜딩은 처음 온 부모의 얼굴(`default`)을 그린다. 고정 참조라 렌더마다 새 객체가 생기지 않는다.
 */
export const FREE_BOOK_RETIRED_OFFER = Object.freeze({
  eligible: false as const,
  reason: FREE_BOOK_RETIRED_REASON,
  storyId: null,
});
