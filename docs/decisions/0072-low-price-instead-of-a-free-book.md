---
adr: 0072
status: accepted
date: 2026-10-26
topic: payments, pricing, funnel
supersedes: 0068
superseded-by:
amends: 0064 (판매 부분 — 묶음을 새로 팔지 않는다. 이용권·유효기간·환불 규칙은 유지)
---

# ADR-0072: 무료 첫 권 대신 낮은 값 — 단권 6,900원 · 묶음 판매 중단

## Context

ADR-0068(2026-10-14)은 「계정당 한 권은 끝까지 무료」로 낯선 부모가 가치를 다 겪게 하고, 두 번째 책을 사는지를
판정 숫자(`second_book_paid`)로 삼았다. ADR-0064(2026-10-06)는 3·5권 묶음을 팔았다.

편집장 결정(2026-10-26, 최종):
1. **무료 첫 권을 없앤다.** 지금부터 새로 내주지 않는다. 이미 받은 책은 그대로 둔다(되돌리지 않는다).
2. **단권 9,900 → 6,900원.**
3. **묶음(3·5권) 판매를 멈춘다.** 이미 산 이용권은 쓰고, 결제 당시 값으로 환불받을 수 있어야 한다.
4. 리포트 상품(`report`, ADR-0070·0071)은 그대로 둔다.

왜:
- **무료 첫 권을 낮은 값이 대신한다.** 무료로 끝까지 준 책은 「가치를 느꼈다」는 신호가 약하다 — 돈을 낸 결제 한 건이
  무료 수령 열 건보다 수요를 더 말해 준다(유료 신호 > 무료 신호).
- **지금이 가장 싸게 되돌릴 때다.** 무료 책을 받은 실제 손님이 **0명**이다 — 약속을 거둬도 깨지는 약속이 없다.
  ADR-0068 이 「부분 비가역」이라 부른 부분(받은 사람에게서 되돌릴 수 없음)이 아직 아무에게도 생기지 않았다.
- 경쟁사(bebiew) 단권 5,900원 — 9,900원은 비교 앞에서 비쌌다. 6,900원은 그 근처로 내려가되 같은 값까지 내리지는 않는다.

제약:
- 프로덕션은 `BUNDLE_ENABLED=on`(서버 시크릿)·`VITE_BUNDLE=on`(Vercel)이다. **`spend-credit` 이 같은 서버 스위치를 본다**
  (`isBundleEnabledServer()`) — 스위치를 끄면 이미 산 이용권을 못 쓴다. 약관의 이용권 조항(제7조 · 제8조 ④)도 프런트 스위치를 본다.
- 약관 제8조 ④ 제2호는 차감 단가를 「단품 상품의 판매가격(**결제 당시 9,900원**)」이라고 **숫자로** 약속했다.

## Decision

**① 단권 6,900원.** 서버 `_shared/pricing.ts`(`PRODUCTS.single`·`DIGITAL_STORY_PRICE_KRW`)와 프런트
`src/lib/checkoutProduct.ts`(`DIGITAL_STORY_PRODUCT`·`CHECKOUT_PRODUCTS`)를 같은 커밋에서 바꾼다(`pricingSync.test.ts`).
문구는 전부 `DIGITAL_PRICE_LABEL` 에서 꽂는다 — 숫자를 손으로 적은 곳은 import 를 못 하는 `seoPages.ts` 하나뿐이고 테스트가 대조한다.

**② 묶음은 «스위치»가 아니라 «판매 목록»으로 멈춘다.** 스위치는 켠 채 둔다.
- 서버: `RETIRED_PRODUCTS = {bundle3, bundle5}` + `isSellableProduct()`. `create-payment-order` 가 **묶음 스위치 검사보다 먼저**
  410 `bundle_retired` 로 끊는다. 카탈로그 행은 지우지 않는다 — 지난 주문의 원장·이용권 권수·환불이 읽는다.
- 프런트: `SELLABLE_CHECKOUT_PRODUCTS` = 단권 하나. 결제 시트는 판매 목록이 둘 이상일 때만 고르기 보드를 그린다 —
  한 칸짜리 «고르기»를 그리지 않는다. 이용권 칸(«이용권 1장으로 이 책 열기»)은 그대로다.
- 이미 산 이용권: 쓰기(`spend-credit`)·승인(`confirm-payment`)·환불(`refundQuote`)은 판매 목록을 보지 않는다.

**③ 묶음 환불 단가는 9,900원으로 동결한다.** `refundQuote` 는 이미 lot 에 동결된 값(`single_price_krw`)을 쓴다 — 바꾸지 않았다.
다만 lot 을 **만들 때** 라이브 단권가(`PRODUCTS.single.amount`)를 박던 것을 `BUNDLE_ERA_SINGLE_PRICE_KRW = 9900` 으로 바꿨다.
배포 전에 발급돼 배포 뒤에 승인되는 묶음 주문이 6,900을 동결하면 약관 숫자(9,900)와 어긋나기 때문이다.

**④ 무료 한 권은 서버가 끊고, 화면은 말하지 않는다.**
- 서버(권위): `FREE_BOOK_GRANTS_OPEN = false`(`_shared/pricing.ts`). `claim-free-book` 이 인증 뒤·DB 앞에서
  조회엔 `{eligible:false, reason:"retired"}`(200), 발급엔 410 `free_book_retired`. DB 함수·표(`claim_free_book`·`free_book_grants`)는 그대로.
- 화면: `FREE_BOOK_OFFERED = false`(`src/lib/freeBookOffered.ts`). `useFreeBookOffer` 가 서버를 부르지 않고 `retired` 답을 주고,
  `landingPriceFace` 는 늘 `paid`, `landingCtaFace` 는 늘 `neutral`. 결제 시트·챗 결제벽·잠긴 미리보기는 서버 답과 **무관하게**
  스위치를 한 번 더 본다(두 겹). 비로그인 낙관적 약속(「카카오로 계속하고 끝까지 무료로 보기」)도 사라진다.
- 문구: 「첫 권은 끝까지 무료」류를 전부 걷고, 참인 말만 남긴다 — 「미리보기 무료」(1분 만들기 = 앞 몇 장, 아이가 직접 = 대화 앞부분)
  와 「한 권에 ₩6,900」. 챗 결제벽 가격 줄은 「동화책 한 권 ₩6,900 · 한 번 결제로 끝」(ADR-0068 이전 문구, 다시 참).

## Consequences

- 이미 받은 무료 책·이미 산 이용권은 그대로 열려 있고 쓸 수 있다. 환불은 결제 당시 값(9,900 기준 차감)이다.
- 약관 본문은 **바꾸지 않았다** — 단권 값은 「서비스 화면에 표시된 바」를 따르고(제7조 ①), 묶음 조항은 이미 산 이용권의 규칙으로
  여전히 참이다(「판매할 수 있습니다」는 허용 문구). 그래서 `LEGAL_VERSION` 을 올리지 않는다(재동의 없음).
- 무료 한 권 계측(`free_book_offered`·`free_book_blocked`·`second_book_paywall`·`free_book_claimed`)은 이제 0으로 남는다.
  `second_book_paid` 는 서버가 «무료를 받았던 계정의 결제»로 세므로 기존 수령자 몫만 남는다.
- 휴면 코드: 무료 경로(결제 시트 무료 칸·`claimFreeBook`·`FREE_BOOK_*` 문구)와 묶음 고르기 보드는 지우지 않고 스위치 뒤에 남겼다.
  휴면 경로의 테스트는 스위치를 켠 목으로 계속 돈다(`freeBookCheckout.test.tsx`·`useFreeBookOffer.test.tsx`).
  은퇴 계약은 `freeBookRetired.test.tsx`·`pricing.test.ts`·`orderProductWiring.test.ts`·`freeBookWiring.test.ts` 가 잠근다.
- 묶음을 되살리려면 값부터 다시 정해야 한다 — 3권 권당 7,900 이 이제 단권 6,900 보다 비싸다(`pricing.test.ts` 가 막는다).
- **배포 순서**: 머지하면 Vercel 이 프런트를 자동 배포한다. 그 사이 Edge 가 옛 판이면 화면은 6,900, 결제창(서버 원장 금액)은 9,900 이 된다.
  그래서 머지 직후 **Edge 넷을 먼저**(`create-payment-order`·`confirm-payment`·`toss-webhook`·`claim-free-book` — `edge_deps.ts` 산출)
  배포하고 실측한다. 반대 창(Edge 먼저·옛 프런트)은 손님에게 유리한 쪽이다(9,900 표시, 6,900 청구 · 무료 버튼 → 410 → 「무료로 열지 못했어요」).

## Alternatives

- **스위치(`BUNDLE_ENABLED`/`VITE_BUNDLE`)를 끈다** — 기각. `spend-credit` 이 같은 스위치를 봐서 이미 산 이용권이 막히고,
  약관 이용권 조항이 사라져 보유자의 규칙이 계약서에서 없어진다.
- **무료 경로 코드를 통째로 지운다** — 이번엔 기각. 결제 시트·잠긴 미리보기·랜딩 네 화면을 동시에 뜯는 변경이라 회귀면이 크다.
  스위치 하나 + 두 겹 방어로 같은 결과를 얻고, 정리는 별도 스프린에서.
- **차감 단가를 새 단권가(6,900)로 바꾼다** — 기각. 약관이 「결제 당시 9,900원」을 숫자로 약속했다.
