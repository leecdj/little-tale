import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creditsToGrant,
  creditsForProduct,
  expiresAtFrom,
  isLive,
  liveBalance,
  canSpend,
  pickLotToSpend,
  refundableKrw,
  lotToCreate,
  type CreditLot,
} from "./storyCredits.ts";
import { CREDIT_VALID_DAYS } from "./pricing.ts";

const NOW = new Date("2026-10-06T00:00:00Z");
const day = (n: number) => new Date(NOW.getTime() + n * 86400000).toISOString();

function lot(over: Partial<CreditLot> = {}): CreditLot {
  return {
    id: "lot-1",
    productKey: "bundle3",
    granted: 2,
    remaining: 2,
    unitPriceKrw: 7900,
    expiresAt: day(365),
    ...over,
  };
}

/* ── 적립 권수 ───────────────────────────────────────────────── */

test("🔴 지금 여는 한 권은 적립하지 않는다 — 3권 사고 4권 보면 안 된다", () => {
  assert.equal(creditsToGrant(1), 0);
  assert.equal(creditsToGrant(3), 2);
  assert.equal(creditsToGrant(5), 4);
});

test("creditsToGrant: 말이 안 되는 입력은 0", () => {
  for (const bad of [0, -1, 2.5, NaN, Infinity]) {
    assert.equal(creditsToGrant(bad), 0, `${bad}가 적립됐다`);
  }
});

test("creditsForProduct: 상품 키로 바로 — 단권은 0", () => {
  assert.equal(creditsForProduct("single"), 0);
  assert.equal(creditsForProduct("bundle3"), 2);
  assert.equal(creditsForProduct("bundle5"), 4);
});

/* ── 만료 ────────────────────────────────────────────────────── */

test("만료는 결제일 + 유효기간 — 결제 건마다 따로(결정 D)", () => {
  const a = expiresAtFrom(new Date("2026-10-06T09:00:00Z"));
  const b = expiresAtFrom(new Date("2026-12-25T09:00:00Z"));
  assert.notEqual(a, b, "두 결제가 같은 날 만료되면 건별 계산이 아니다");
  const diff = (new Date(a).getTime() - new Date("2026-10-06T09:00:00Z").getTime()) / 86400000;
  assert.equal(Math.round(diff), CREDIT_VALID_DAYS);
});

test("🔴 만료된 lot은 잔량에 안 들어간다 — 들어가면 못 쓰는 권수를 보여준다", () => {
  const expired = lot({ expiresAt: day(-1) });
  assert.equal(isLive(expired, NOW), false);
  assert.equal(liveBalance([expired], NOW), 0);
  assert.equal(canSpend([expired], NOW), false);
});

test("경계: 만료 시각 '정각'은 이미 끝난 것으로 본다", () => {
  const atEdge = lot({ expiresAt: NOW.toISOString() });
  assert.equal(isLive(atEdge, NOW), false);
});

test("remaining 0은 살아 있지 않다", () => {
  assert.equal(isLive(lot({ remaining: 0 }), NOW), false);
});

/* ── 잔량 ────────────────────────────────────────────────────── */

test("잔량은 살아 있는 lot들의 합", () => {
  const lots = [
    lot({ id: "a", remaining: 2 }),
    lot({ id: "b", remaining: 4, productKey: "bundle5", unitPriceKrw: 6900 }),
    lot({ id: "c", remaining: 3, expiresAt: day(-5) }), // 만료 — 안 센다
  ];
  assert.equal(liveBalance(lots, NOW), 6);
  assert.equal(canSpend(lots, NOW), true);
});

test("lot이 하나도 없으면 잔량 0", () => {
  assert.equal(liveBalance([], NOW), 0);
  assert.equal(canSpend([], NOW), false);
  assert.equal(pickLotToSpend([], NOW), null);
});

/* ── 차감 순서 ───────────────────────────────────────────────── */

test("🔴 먼저 만료될 것부터 쓴다 — 아니면 먼저 산 게 만료돼 사라진다", () => {
  const soon = lot({ id: "soon", expiresAt: day(10) });
  const later = lot({ id: "later", expiresAt: day(300) });
  assert.equal(pickLotToSpend([later, soon], NOW)?.id, "soon");
  assert.equal(pickLotToSpend([soon, later], NOW)?.id, "soon");
});

test("만료일이 같으면 결정론적으로 고른다 — 같은 입력에 같은 답", () => {
  const a = lot({ id: "aaa" });
  const b = lot({ id: "bbb" });
  assert.equal(pickLotToSpend([b, a], NOW)?.id, "aaa");
  assert.equal(pickLotToSpend([a, b], NOW)?.id, "aaa");
});

test("만료된 것은 고르지 않는다", () => {
  const dead = lot({ id: "dead", expiresAt: day(-1) });
  const alive = lot({ id: "alive", expiresAt: day(200) });
  assert.equal(pickLotToSpend([dead, alive], NOW)?.id, "alive");
});

/* ── 환불 (결정 E) ───────────────────────────────────────────── */

test("환불액 = 남은 권수 × 권당 단가 — 쓴 권수는 안 돌려준다", () => {
  // 3권(23,700) 사서 1권 썼다 → 이용권 2권 중 1권 남음 → 7,900원
  assert.equal(refundableKrw(lot({ granted: 2, remaining: 1 }), NOW), 7900);
  // 한 권도 안 썼다 → 2권 × 7,900
  assert.equal(refundableKrw(lot({ granted: 2, remaining: 2 }), NOW), 15800);
  // 5권짜리는 단가가 다르다
  assert.equal(
    refundableKrw(lot({ productKey: "bundle5", granted: 4, remaining: 4, unitPriceKrw: 6900 }), NOW),
    27600,
  );
});

test("다 썼으면 환불액 0", () => {
  assert.equal(refundableKrw(lot({ remaining: 0 }), NOW), 0);
});

test("🔴 만료된 이용권은 환불하지 않는다 — 유효기간이 지나면 권리가 없다", () => {
  assert.equal(refundableKrw(lot({ remaining: 2, expiresAt: day(-1) }), NOW), 0);
});

test("🔴 환불은 **적립 당시** 단가로 한다 — 나중에 가격이 올라도 내려도", () => {
  // lot에 박힌 unitPriceKrw를 쓰지 카탈로그를 다시 보지 않는다.
  const oldPrice = lot({ remaining: 2, unitPriceKrw: 5000 });
  assert.equal(refundableKrw(oldPrice, NOW), 10000);
});

/* ── 적립 재료 ───────────────────────────────────────────────── */

test("🔴 단권은 lot을 만들지 않는다 — 만들면 공짜 책이 한 권 생긴다", () => {
  assert.equal(lotToCreate("single", NOW), null);
});

test("번들은 권수·단가·만료가 채워진 lot 재료를 준다", () => {
  const a = lotToCreate("bundle3", NOW);
  assert.deepEqual(a, {
    granted: 2,
    remaining: 2,
    unitPriceKrw: 7900,
    expiresAt: expiresAtFrom(NOW),
  });
  const b = lotToCreate("bundle5", NOW);
  assert.equal(b?.granted, 4);
  assert.equal(b?.unitPriceKrw, 6900);
});

test("적립 직후 그 lot은 바로 쓸 수 있다", () => {
  const made = lotToCreate("bundle3", NOW)!;
  const fresh: CreditLot = { id: "new", productKey: "bundle3", ...made };
  assert.equal(isLive(fresh, NOW), true);
  assert.equal(liveBalance([fresh], NOW), 2);
});
