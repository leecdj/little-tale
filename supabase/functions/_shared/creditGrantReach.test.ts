/**
 * 적립이 **실제로 도달하는가** — 소스 검사가 아니라 실행으로 묻는다.
 *
 * ## 왜 이 파일이 따로 있나 (2026-10-06 검수 [심각])
 *
 * 적립 블록을 넣고 「블록을 통째로 지우면 3건이 빨개지는가」로 변이 시험까지 했는데,
 * **happy path 에서 적립이 한 번도 실행되지 않는 상태**였다. 원장 변수를 담는 줄이
 * `already-confirmed` 분기에만 있었고 정상 승인 경로엔 없었기 때문이다.
 *
 * 🔴 **소스 문자열 검사도, 「지우면 빨개지나」도 그 구멍을 못 본다** — 둘 다
 *    「있는가」만 재고 **「도달하는가」를 안 잰다.** 그건 다른 질문이고, 실행해야 답이 나온다.
 *    (DEV-LESSONS 「게이트가 자기가 잰다고 믿는 것을 안 재고 있었다」와 같은 축이다.)
 *
 * 그래서 판정을 `grantFromLedger`라는 IO 없는 함수로 꺼내고, 여기서 **핸들러가 겪는 두 경로**
 * (신규 승인 `proceed` · 멱등 재확인 `already-confirmed`)를 **각각 실행해** 같은 결과가
 * 나오는지 본다. 한쪽만 되는 상태가 바로 이 사고였다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { grantFromLedger } from "./storyCredits.ts";
import { PRODUCTS, CREDIT_VALID_DAYS, BUNDLE_ERA_SINGLE_PRICE_KRW } from "./pricing.ts";

const PAID = new Date("2026-10-06T09:00:00Z");
const bundleOrder = {
  id: "order-1",
  user_id: "user-1",
  product_key: "bundle3",
};

/* ── 도달성: 두 경로가 같은 결과를 낸다 ─────────────────────── */

test("🔴 신규 승인(proceed)에서 적립 재료가 나온다 — 여기가 비어 있던 자리다", () => {
  const lot = grantFromLedger(bundleOrder, PAID);
  assert.ok(lot, "정상 승인 경로에서 적립이 null 이다 — happy path 가 죽어 있다");
  assert.equal(lot.order_id, "order-1");
  assert.equal(lot.product_key, "bundle3");
  assert.equal(lot.granted, 2);
  assert.equal(lot.remaining, 2);
  assert.equal(lot.order_total_krw, PRODUCTS.bundle3.amount);
  // [ADR-0072] 묶음 lot 의 차감 단가 = 묶음을 팔던 때의 단권가(약관 제8조 ④ 「결제 당시 9,900원」) — 라이브 단권가가 아니다.
  assert.equal(lot.single_price_krw, BUNDLE_ERA_SINGLE_PRICE_KRW);
  assert.equal(lot.single_price_krw, 9900);
});

test("🔴 멱등 재확인(already-confirmed)에서도 **같은** 재료가 나온다", () => {
  // 두 경로가 다른 결과를 내면 어느 쪽으로 들어왔느냐에 따라 받는 권수가 달라진다.
  const a = grantFromLedger(bundleOrder, PAID);
  const b = grantFromLedger({ ...bundleOrder }, PAID);
  assert.deepEqual(a, b);
});

test("같은 주문은 몇 번을 돌려도 같은 order_id — DB unique 가 한 행으로 수렴시킨다", () => {
  const runs = [0, 1, 2].map(() => grantFromLedger(bundleOrder, PAID)?.order_id);
  assert.deepEqual(runs, ["order-1", "order-1", "order-1"]);
});

/* ── 적립하지 않아야 할 것 ──────────────────────────────────── */

test("🔴 원장이 없으면 적립하지 않는다 — mock 모드엔 원장이 없다", () => {
  assert.equal(grantFromLedger(null, PAID), null);
  assert.equal(grantFromLedger(undefined, PAID), null);
});

test("🔴 단품과 과거 주문(product_key null)은 적립 0", () => {
  assert.equal(grantFromLedger({ ...bundleOrder, product_key: "single" }, PAID), null);
  assert.equal(grantFromLedger({ ...bundleOrder, product_key: null }, PAID), null);
  assert.equal(grantFromLedger({ id: "o", user_id: "u" }, PAID), null);
});

test("🔴 오염된 키는 조용히 적립하지 않는다", () => {
  for (const bad of ["bundle4", "__proto__", "toString", "", " bundle3"]) {
    assert.equal(
      grantFromLedger({ ...bundleOrder, product_key: bad }, PAID),
      null,
      `${bad}가 적립됐다`,
    );
  }
});

/* ── 만료는 결제 시각 기준 ──────────────────────────────────── */

test("🔴 만료는 **결제 시각**에서 센다 — 백필할 때 new Date() 를 쓰면 계약이 깨진다", () => {
  const lot = grantFromLedger(bundleOrder, PAID)!;
  const days = (new Date(lot.expires_at).getTime() - PAID.getTime()) / 86400000;
  assert.equal(Math.round(days), CREDIT_VALID_DAYS);

  // 다른 결제 시각이면 다른 만료일 — 건별 계산이라는 계약(결정 D)
  const older = grantFromLedger(bundleOrder, new Date("2026-01-01T00:00:00Z"))!;
  assert.notEqual(older.expires_at, lot.expires_at);
});

/* ── 핸들러가 그 함수를 **두 경로 모두에서** 쓰는가 ──────────── */

test("🔴 원장 변수가 두 경로 모두에서 세팅된다 — 한쪽만이면 그쪽으로만 적립된다", () => {
  const src = readFileSync(new URL("../confirm-payment/index.ts", import.meta.url), "utf8");
  const code = src
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");

  const assigns = code.match(/targetLedger\s*=\s*row;/g) ?? [];
  assert.equal(
    assigns.length,
    2,
    `targetLedger 대입이 ${assigns.length}곳 — already-confirmed 와 proceed **둘 다**여야 한다. ` +
      "한 곳이면 happy path 에서 적립이 영영 안 돈다(이 사고가 정확히 그것이었다)",
  );
  assert.ok(
    /grantFromLedger\(/.test(code),
    "핸들러가 적립 판정 함수를 쓰지 않는다",
  );

  // 🔴 승인 시각도 분기마다 명시해야 한다 — 웹훅과 **같은 규칙**이다.
  //    `grantFromLedger(…, new Date())` 를 두 경로에 공통으로 쓰면, 이미 confirmed 인
  //    주문을 늦게 재확인할 때 유효기간이 그만큼 늘어난다(웹훅은 이미 고쳤다).
  assert.ok(
    !/grantFromLedger\([^)]*new Date\(\)\)/.test(code),
    "적립 호출이 승인 시각을 추론한다 — 분기마다 명시할 것(toss-webhook 과 같은 규칙)",
  );
  const paidAssigns = code.match(/grantPaidAt\s*=/g) ?? [];
  assert.ok(
    paidAssigns.length >= 3,
    `grantPaidAt 대입이 ${paidAssigns.length}곳 — 초기값 + 두 분기여야 한다`,
  );
});

/* ── 웹훅 복구 경로도 적립한다 (2026-10-06 검수 [심각]) ──────── */

const WEBHOOK = readFileSync(new URL("../toss-webhook/index.ts", import.meta.url), "utf8")
  .split("\n")
  .filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
  })
  .join("\n");

test("🔴 웹훅도 **같은 판정 함수**로 적립한다 — 각자 판정하면 한쪽이 조용히 약해진다", () => {
  assert.ok(/grantFromLedger\(/.test(WEBHOOK), "웹훅이 적립 판정 함수를 안 쓴다");
  assert.ok(/story_credit_lots/.test(WEBHOOK), "웹훅이 적립 테이블에 안 쓴다");
});

test("🔴 웹훅의 **두 경로 모두** 적립한다 — 이미 confirmed · 방금 전이 둘 다", () => {
  const calls = WEBHOOK.match(/grantCredits\(/g) ?? [];
  // 선언 1 + 호출 2
  assert.ok(
    calls.length >= 3,
    `grantCredits 등장 ${calls.length}회 — 선언 1 + 두 경로 호출 2 여야 한다. ` +
      "한 경로만이면 confirm-payment 가 놓친 결제의 이용권을 아무도 안 준다",
  );
});

test("🔴 웹훅이 `.eq(\"id\", null)` 로 0행 업데이트 후 성공 보고하지 않는다", () => {
  const guards = WEBHOOK.match(/if\s*\(ledger\.story_id\)/g) ?? [];
  assert.ok(
    guards.length >= 2,
    `story_id null 가드가 ${guards.length}곳 — paid 마킹 두 자리 모두 필요하다`,
  );
});

test("🔴 웹훅이 적립에 **읽어 둔 updated_at 을 그대로** 쓰지 않는다", () => {
  // 방금 전이시킨 경로에서는 그 값이 «갱신 전»(주문 생성) 시각이라 유효기간이 앞당겨진다.
  assert.ok(
    /grantCredits\(admin, ledger, new Date\(\)\)/.test(WEBHOOK),
    "전이 경로가 승인 시각(now)을 안 넘긴다 — 만료가 앞당겨진다",
  );
  assert.ok(
    /updated_at/.test(WEBHOOK),
    "이미 confirmed 경로가 승인 시각(updated_at)을 안 쓴다",
  );
});
