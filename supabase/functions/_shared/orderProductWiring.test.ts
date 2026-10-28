/**
 * 주문 발급의 **상품 배선**을 잠근다 — 금액과 권수가 어디서 오는가.
 *
 * 거동 테스트가 아니라 소스 계약 검사다(Edge 함수는 Deno 런타임이라 node:test 가 못 띄운다).
 * 여기서 막는 결함은 전부 **돈이 새는 쪽**이다:
 *
 *   ① 클라이언트가 보낸 금액을 쓰면 → 위조로 3권을 9,900원에 산다
 *   ② 모르는 상품 키를 기본값으로 떨어뜨리면 → 오타 하나가 같은 결과를 만든다
 *   ③ pending 재사용이 금액만 보면 → 1권 pending 을 3권 주문으로 재사용해 2권을 공짜로 준다
 *   ④ 적립 권수를 원장에 안 박으면 → 승인 때 클라이언트 말을 다시 듣게 된다
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";

const SRC = readFileSync(new URL("../create-payment-order/index.ts", import.meta.url), "utf8");

/** 주석 줄을 걷어낸 코드 — 주석에 적힌 단어가 가드를 통과시키면 안 된다. */
const CODE = SRC.split("\n")
  .filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
  })
  .join("\n");

test("🔴 금액은 카탈로그에서 온다 — 요청 본문에서 오지 않는다", () => {
  assert.ok(
    /resolveProduct\(/.test(CODE),
    "resolveProduct 를 쓰지 않는다 — 금액의 출처가 카탈로그가 아니다",
  );
  assert.ok(
    !/body\.amount|body\?\.amount/.test(CODE),
    "요청 본문의 amount 를 읽는다 — 금액 위조가 열린다",
  );
  assert.ok(
    /amount:\s*product\.amount/.test(CODE),
    "원장에 넣는 금액이 product.amount 가 아니다",
  );
});

test("🔴 모르는 상품 키는 400 — 기본값으로 떨어뜨리지 않는다", () => {
  const at = CODE.indexOf("resolveProduct(");
  const near = CODE.slice(at, at + 260);
  assert.ok(
    /if\s*\(!product\)/.test(near) && /400/.test(near),
    "resolveProduct 실패를 400 으로 끊지 않는다 — 오타 하나가 조용히 단품 금액으로 번들을 판다",
  );
});

test("🔴 pending 재사용은 상품까지 맞아야 한다 — 금액만 보면 공짜 책이 생긴다", () => {
  assert.ok(
    /product_key/.test(CODE) && /status",\s*"pending"/.test(CODE),
    "pending 조회에 product_key 조건이 없다",
  );
  // 단품은 구(舊) 주문(product_key null)도 받아야 하고, 번들은 정확히 일치해야 한다.
  assert.ok(
    /product_key\.is\.null,product_key\.eq\.single/.test(CODE),
    "단품 재사용이 과거 주문(product_key null)을 못 받는다 — 매번 새 행이 쌓인다",
  );
  assert.ok(
    /\.eq\("product_key",\s*product\.key\)/.test(CODE),
    "번들 재사용이 product_key 로 좁혀지지 않는다",
  );
});

test("🔴 `.is()` 로 문자열을 비교하지 않는다 — null·boolean 전용이다", () => {
  assert.ok(
    !/\.is\("product_key",\s*product\.key/.test(CODE),
    "`.is()` 에 문자열을 넘긴다 — 조건이 조용히 안 걸린다",
  );
});

test("🔴 적립 권수를 원장에 박는다 — 승인 때 클라이언트 말을 다시 듣지 않기 위해", () => {
  assert.ok(
    /credits_granted:\s*creditsGranted/.test(CODE),
    "credits_granted 를 원장에 안 쓴다 — 적립 권수의 진실이 원장 밖에 남는다",
  );
  assert.ok(
    /creditsForProduct\(/.test(CODE),
    "적립 권수를 카탈로그에서 계산하지 않는다",
  );
});

test("재사용 경로와 신규 경로가 같은 금액을 돌려준다", () => {
  const rets = CODE.match(/amount:\s*product\.amount/g) ?? [];
  assert.ok(
    rets.length >= 3,
    `amount: product.amount 가 ${rets.length}곳 — 재사용 응답·insert·신규 응답 셋 다여야 한다`,
  );
  assert.ok(
    !/amount:\s*DIGITAL_STORY_PRICE_KRW/.test(CODE),
    "단품 상수를 아직 금액으로 쓰는 자리가 있다 — 번들에서 틀린 금액을 돌려준다",
  );
});

/**
 * 🔴 **서버 게이트가 살아 있는가.**
 *
 * 이 테스트가 없을 때 검수자가 게이트 3줄을 통째로 지우고 돌렸더니 **5,831개가 전부 초록**이었다
 * (2026-10-06 재검수 [심각]). 장치를 만든 것과 그 장치가 지켜지는 것은 다른 일이다 —
 * 다음에 누가 이 파일을 리팩터하거나 머지 충돌을 잘못 풀면 **조용히 사라진다.**
 *
 * 위치까지 본다: `resolveProduct` 실패 검사 **뒤**, DB 쓰기 **앞**. 뒤로 밀리면
 * 게이트를 통과하기 전에 주문이 먼저 만들어진다.
 */
test("🔴 묶음은 서버 게이트를 통과해야 한다 — 프런트 플래그는 Edge 를 못 막는다", () => {
  assert.ok(
    /isBundleEnabledServer\(\)/.test(CODE),
    "서버 게이트 호출이 없다 — 본문에 productKey 만 넣으면 묶음 주문이 발급된다",
  );
  assert.ok(
    /product\.key\s*!==\s*"single"\s*&&\s*!isBundleEnabledServer\(\)/.test(CODE),
    "게이트 조건이 「단품이 아니고 && 꺼져 있으면」 모양이 아니다",
  );
  const near = CODE.slice(CODE.indexOf("isBundleEnabledServer()"), CODE.indexOf("isBundleEnabledServer()") + 160);
  assert.ok(/400/.test(near), "게이트가 400 으로 끊지 않는다");
});

test("🔴 게이트는 상품 해석 뒤 · DB 쓰기 앞에 있다", () => {
  const iResolve = CODE.indexOf("resolveProduct(");
  const iGate = CODE.indexOf("isBundleEnabledServer()");
  const iInsert = CODE.indexOf('.from("payment_orders")');
  assert.ok(iResolve > 0 && iGate > 0 && iInsert > 0, "세 지점 중 하나를 못 찾았다");
  assert.ok(iGate > iResolve, "게이트가 상품 해석보다 앞이다 — 무엇을 막을지 모르는 채 판정한다");
  assert.ok(iGate < iInsert, "게이트가 DB 접근보다 뒤다 — 막기 전에 주문이 먼저 만들어진다");
});

test("🔴 프런트 플래그를 Edge 에서 import 하지 않는다 — Deno 에는 그 값이 없다", () => {
  assert.ok(
    !/bundleFlag/.test(CODE),
    "Edge 가 프런트 플래그를 읽는다 — import.meta.env 는 Deno 에 없어 **항상 꺼진다**",
  );
});

/* ── 승인 시 적립 배선 (Task 6) ─────────────────────────────── */

const CONFIRM = readFileSync(new URL("../confirm-payment/index.ts", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
  })
  .join("\n");

test("🔴 적립 권수를 **원장에서** 읽는다 — 요청 본문이 아니라", () => {
  // 판정은 `grantFromLedger` 안으로 옮겼다(도달성을 실행으로 재려고 — creditGrantReach.test.ts).
  // 핸들러는 그 함수에 **원장 행**을 넘기기만 한다.
  assert.ok(/grantFromLedger\(targetLedger/.test(CONFIRM), "원장 기반 판정을 안 쓴다");
  assert.ok(
    /story_credit_lots/.test(CONFIRM),
    "적립 테이블에 쓰지 않는다 — 묶음을 팔고 이용권을 안 준다",
  );
  assert.ok(
    !/body\.productKey|req\.productKey/.test(CONFIRM),
    "요청 본문의 productKey 를 읽는다 — bundle5 를 보내고 9,900원 내는 길이 열린다",
  );
});

test("🔴 중복 적립은 unique 위반(23505)을 성공으로 읽는다 — 재시도·웹훅이 겹친다", () => {
  assert.ok(
    /23505/.test(CONFIRM),
    "unique 위반을 따로 다루지 않는다 — 멱등 재확인이 500 으로 떨어진다",
  );
});

test("🔴 적립은 paid 마킹 **뒤**다 — 앞이면 적립 실패가 책을 못 열게 한다", () => {
  const iPaid = CONFIRM.indexOf('payment_status: "paid"');
  const iGrant = CONFIRM.indexOf("story_credit_lots");
  assert.ok(iPaid > 0 && iGrant > 0, "두 지점 중 하나를 못 찾았다");
  assert.ok(iGrant > iPaid, "적립이 paid 마킹보다 앞이다 — 돈은 나갔는데 책이 안 열린다");
});

test("🔴 열 책이 없는 주문(묶음만 구매)에 .eq(\"id\", null) 을 쏘지 않는다", () => {
  const at = CONFIRM.indexOf('payment_status: "paid"');
  const before = CONFIRM.slice(Math.max(0, at - 300), at);
  assert.ok(
    /if\s*\(targetStoryId\)/.test(before),
    "null 가드가 없다 — 0행을 고치고 성공으로 보고한다(Edge 는 typecheck 대상이 아니라 아무도 안 잡는다)",
  );
});

/* ── [ADR-0070] 책 없는 상품 `report` — 책 경로를 타지 않는다 ─────────────────────── */
test("🔴 리포트 주문은 책을 해석하지 않고 story_id 없이 발급된다", () => {
  const iReport = CODE.indexOf("product.books === 0");
  const iOwned = CODE.indexOf("resolveOwnedStoryId(");
  assert.ok(iReport > 0, "리포트 분기(product.books === 0)가 없다 — 책 없는 결제가 책 경로로 떨어진다");
  assert.ok(iReport < iOwned, "리포트 분기가 소유권 해석 **뒤**에 있다 — 책이 없는 손님이 404 를 받는다");
  const branch = CODE.slice(iReport, iOwned);
  assert.ok(/story_id:\s*null/.test(branch), "리포트 주문에 story_id 가 null 로 들어가지 않는다");
  assert.ok(/storyId:\s*null/.test(branch), "리포트 응답이 storyId null 을 돌려주지 않는다 — 프런트가 dbStoryId 를 세운다");
  assert.ok(/amount:\s*product\.amount/.test(branch), "리포트 금액도 카탈로그에서 와야 한다");
  assert.ok(/\.eq\("product_key",\s*product\.key\)/.test(branch) && /status",\s*"pending"/.test(branch), "리포트 pending 재사용이 상품으로 좁혀지지 않는다");
});

/* ── [ADR-0072] 묶음 판매 중단 — 스위치가 켜져 있어도 새 주문은 410 ─────────────────────── */
test("🔴 [ADR-0072] 판매 중단 상품은 묶음 스위치와 무관하게 410 으로 끊긴다", () => {
  const iResolve = CODE.indexOf("resolveProduct(");
  const iRetired = CODE.indexOf("isSellableProduct(product.key)");
  const iGate = CODE.indexOf("isBundleEnabledServer()");
  const iInsert = CODE.indexOf('.from("payment_orders")');
  assert.ok(iRetired > 0, "판매 중단 검사(isSellableProduct)가 없다 — BUNDLE_ENABLED=on 인 프로덕션에서 묶음이 팔린다");
  assert.ok(iRetired > iResolve, "판매 중단 검사가 상품 해석보다 앞이다");
  // 🔴 스위치 검사보다 **앞**이어야 한다 — 스위치가 켜진 프로덕션에서 스위치가 먼저 「통과」시키면 안 된다.
  assert.ok(iRetired < iGate, "판매 중단 검사가 묶음 스위치 뒤에 있다");
  assert.ok(iRetired < iInsert, "판매 중단 검사가 DB 접근보다 뒤다 — 막기 전에 주문이 만들어진다");
  const near = CODE.slice(iRetired, iRetired + 200);
  assert.ok(/if\s*\(!isSellableProduct\(product\.key\)\)/.test(CODE), "판매 중단 조건이 부정(!) 검사가 아니다");
  assert.ok(/410/.test(near) && /bundle_retired/.test(near), "판매 중단을 410 bundle_retired 로 답하지 않는다");
  // 스위치 검사가 이 분기를 우회할 길이 없다 — 스위치 쪽은 «꺼져 있으면 막는다»만 하고 «켜져 있으면 연다»가 아니다.
  assert.ok(!/isBundleEnabledServer\(\)\s*\)\s*\{[^}]*isSellableProduct/.test(CODE), "판매 중단 검사가 스위치 분기 안에 들어가 있다");
});

test("🔴 [ADR-0072] 이용권 쓰기(spend-credit)는 판매 중단 검사를 타지 않는다 — 이미 산 이용권은 쓸 수 있어야 한다", () => {
  const SPEND = readFileSync(new URL("../spend-credit/index.ts", import.meta.url), "utf8");
  assert.ok(!/isSellableProduct|RETIRED_PRODUCTS/.test(SPEND), "spend-credit 이 판매 중단 목록을 본다 — 묶음 보유자가 이용권을 못 쓴다");
  assert.ok(/isBundleEnabledServer\(\)/.test(SPEND), "spend-credit 의 스위치 배선이 바뀌었다 — ADR-0072 는 스위치를 켠 채 두는 전제다");
});
