/**
 * [Q3 페이월] **문구** 플래그. 게이트의 진실은 Edge `CHAT_PAYWALL_Q3`이고
 * 이쪽은 제공기간·환불 고지·약관 8조가 어느 모델을 서술하는지만 정한다.
 *
 * 왜 나뉘어 있나 — 프런트는 403을 보고 페이월을 띄우므로 게이트에 플래그가 필요 없다.
 * 챗 동작은 어느 조합에서도 정상이다(게이트는 서버가 단독 결정).
 *
 * 🔴 **둘은 한 배포 창에서 함께 켠다. 어느 한쪽만 켜지 않는다.** (2026-08-31 정정 —
 *    종전 주석의 *"프런트(문구) 먼저 → Edge(게이트)"* 는 틀렸다.) 깨지는 것은 챗이 아니라
 *    **표시의 진실성**이고, 그게 지금 토스 심사가 보는 축이다:
 *      - 문구 ON · 게이트 OFF → 제공기간이 «남은 이야기가 열려요»로 바뀌는데 상품은 여전히
 *        완성된 책을 즉시 준다. 그 문장이 뜨는 자리가 `/product-info`(심사가 보는 판매
 *        상품 안내)·`HomePage`·결제 시트다. 환불 고지(전상법 17조 6항)도 같이 어긋난다.
 *      - 게이트 ON · 문구 OFF → 약관 8조 ②가 «회사 귀책» 한정 없이 남는다. 현행 모델에선
 *        발생 불가라 무해했지만, 게이트가 켜지면 아이가 챗을 안 끝내는 것만으로 정상 발생한다.
 *    롤백도 같은 규율(한쪽만 되돌리면 위 두 상태 중 하나로 곧장 들어간다).
 *    절차 = `docs/superpowers/plans/2026-08-30-chat-paywall-q3.md`의 「플래그를 켤 때」.
 *
 * 🔴 `import.meta.env?.` — 옵셔널 체이닝. 이 모듈은 `checkoutProduct.ts`를 거쳐
 * `checkoutProduct.test.ts`(node --test, Vite 밖)에서도 로드된다. 그 환경엔
 * `import.meta.env` 자체가 `undefined`라, 여기서 옵셔널 체이닝을 빼면 그 테스트가
 * "Cannot read properties of undefined"로 죽는다. 형제 모듈 `companionFlag.ts`는
 * (node 테스트에서 안 쓰이므로) 이 방어가 없다 — 여긴 필요해서 의도적으로 다르다.
 */
export const isChatPaywallCopyEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env?.VITE_CHAT_PAYWALL_Q3 ?? "").trim().toLowerCase());
