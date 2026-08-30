/**
 * [Q3 페이월] **문구** 플래그. 게이트의 진실은 Edge `CHAT_PAYWALL_Q3`이고
 * 이쪽은 제공기간·환불 고지·약관 8조가 어느 모델을 서술하는지만 정한다.
 *
 * 왜 나뉘어 있나 — 프런트는 403을 보고 페이월을 띄우므로 게이트에 플래그가 필요 없다.
 * 어긋나도 최악은 "문구만 헌것/새것"이고 챗은 정상이다.
 * 켜는 순서: **프런트(문구) 먼저 → Edge(게이트)**.
 *
 * 🔴 `import.meta.env?.` — 옵셔널 체이닝. 이 모듈은 `checkoutProduct.ts`를 거쳐
 * `checkoutProduct.test.ts`(node --test, Vite 밖)에서도 로드된다. 그 환경엔
 * `import.meta.env` 자체가 `undefined`라, 여기서 옵셔널 체이닝을 빼면 그 테스트가
 * "Cannot read properties of undefined"로 죽는다. 형제 모듈 `companionFlag.ts`는
 * (node 테스트에서 안 쓰이므로) 이 방어가 없다 — 여긴 필요해서 의도적으로 다르다.
 */
export const isChatPaywallCopyEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env?.VITE_CHAT_PAYWALL_Q3 ?? "").trim().toLowerCase());
