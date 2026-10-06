/**
 * 잔량 세 상태 + 합산 규칙 (묶음 Task 9).
 *
 * 🔴 이 파일이 지키는 핵심은 **`"unavailable"` 에서 벽이 뜬다**는 것이다.
 *    그 한 줄이 뒤집히면 비로그인 아이가 「다음 질문도 못 받고 벽도 못 보는」 화면에 갇힌다 —
 *    설계검토가 [심각]으로 잡은 바로 그 사고다. 둘로 접으려는 리팩터를 여기서 막는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creditBalanceFromLots,
  shouldShowPaywall,
  shouldSpendCredit,
  creditBalanceLine,
  type CreditLotRow,
} from "./creditBalance.ts";

const NOW = new Date("2026-10-06T12:00:00Z");
const live = (remaining: number): CreditLotRow => ({
  remaining,
  expires_at: "2027-04-04T12:00:00Z",
});

/* ── 합산 ──────────────────────────────────────────────── */

test("살아 있는 lot 들의 remaining 을 더한다", () => {
  assert.equal(creditBalanceFromLots([live(2), live(4)], NOW), 6);
});

test("빈 목록은 0 — 「모름」이 아니다(그건 타입이 따로 말한다)", () => {
  assert.equal(creditBalanceFromLots([], NOW), 0);
});

test("🔴 만료된 lot 은 안 센다 — SQL 의 `expires_at > now()` 와 같은 규칙", () => {
  const expired: CreditLotRow = { remaining: 5, expires_at: "2026-10-06T11:59:59Z" };
  assert.equal(creditBalanceFromLots([expired], NOW), 0);
});

test("경계: 만료 시각이 정확히 now 면 **안 센다**(초과만 살아 있다)", () => {
  const exactly: CreditLotRow = { remaining: 3, expires_at: NOW.toISOString() };
  assert.equal(creditBalanceFromLots([exactly], NOW), 0);
});

test("remaining 0 은 안 센다 — 다 쓴 lot 이 행으로는 남는다", () => {
  assert.equal(creditBalanceFromLots([{ remaining: 0, expires_at: "2027-01-01T00:00:00Z" }], NOW), 0);
});

test("🔴 못 읽는 날짜는 **만료로** 친다 — 모르는 것을 「살아 있다」로 읽으면 벽이 사라진다", () => {
  assert.equal(creditBalanceFromLots([{ remaining: 9, expires_at: "뭐야 이게" }], NOW), 0);
});

test("살아 있는 것과 죽은 것이 섞여 있으면 살아 있는 것만", () => {
  const rows: CreditLotRow[] = [
    live(1),
    { remaining: 7, expires_at: "2026-01-01T00:00:00Z" },
    live(2),
  ];
  assert.equal(creditBalanceFromLots(rows, NOW), 3);
});

/* ── 벽을 띄울까 ────────────────────────────────────────── */

test("잔량이 있으면 벽을 안 띄운다", () => {
  assert.equal(shouldShowPaywall({ creditBalance: 1 }), false);
  assert.equal(shouldShowPaywall({ creditBalance: 3 }), false);
});

test("잔량이 0이면 벽을 띄운다", () => {
  assert.equal(shouldShowPaywall({ creditBalance: 0 }), true);
});

test("조회 중이면 안 띄운다 — 떴다 닫히면 아이 화면이 깜빡인다", () => {
  assert.equal(shouldShowPaywall({ creditBalance: "loading" }), false);
});

test("🔴 잔량을 받을 수 없으면(비로그인·조회 실패) **띄운다**", () => {
  // 안 띄우면 아이는 다음 질문도 못 받고 벽도 못 보는 화면에 갇힌다(서버가 403으로 막으므로).
  // 그리고 ADR-0053 D1: 페이월 카드는 로그인 없이 보여야 chat_paywall_shown 이 전원에게 잡힌다.
  assert.equal(shouldShowPaywall({ creditBalance: "unavailable" }), true);
});

test("🔴 「조회 중」과 「영영 안 옴」이 **다른 답**을 낸다 — 둘로 접으면 여기서 깨진다", () => {
  assert.notEqual(
    shouldShowPaywall({ creditBalance: "loading" }),
    shouldShowPaywall({ creditBalance: "unavailable" }),
  );
});

/* ── 책장 머리 줄 ──────────────────────────────────────── */

test("남은 이야기 N권", () => {
  assert.equal(creditBalanceLine(3), "남은 이야기 3권");
  assert.equal(creditBalanceLine(1), "남은 이야기 1권");
});

test("🔴 0·모름에서는 줄을 **안 그린다** — 「0권」은 가진 적 없는 사람에게 상실감을 준다", () => {
  assert.equal(creditBalanceLine(0), null);
  assert.equal(creditBalanceLine("loading"), null);
  assert.equal(creditBalanceLine("unavailable"), null);
});

test("🔴 재화 낱말을 쓰지 않는다 — 「코인·포인트·충전」은 아이 쪽 어휘다", () => {
  const line = creditBalanceLine(5) ?? "";
  for (const banned of ["코인", "포인트", "충전", "크레딧"]) {
    assert.ok(!line.includes(banned), `「${banned}」이 책장 줄에 있다`);
  }
});

/* ── 이용권으로 조용히 열까 ────────────────────────────── */

const STORY = "11111111-2222-3333-4444-555555555555";

test("잔량이 있고 대상 책이 있으면 쓴다", () => {
  assert.equal(shouldSpendCredit({ creditBalance: 1, dbStoryId: STORY }), true);
  assert.equal(shouldSpendCredit({ creditBalance: 5, dbStoryId: STORY }), true);
});

test("잔량이 0이면 안 쓴다 — 벽이 뜬다", () => {
  assert.equal(shouldSpendCredit({ creditBalance: 0, dbStoryId: STORY }), false);
});

test("🔴 대상 책이 없으면 **안 쓴다** — 이용권만 사라지고 책은 안 열리는 모양을 막는다", () => {
  for (const id of [null, "", "   "]) {
    assert.equal(
      shouldSpendCredit({ creditBalance: 3, dbStoryId: id }),
      false,
      `dbStoryId=${JSON.stringify(id)} 인데 쓰려 한다`,
    );
  }
});

test("🔴 「조회 중」엔 안 쓴다 — 기다리면 아이 화면이 멈춘 것처럼 보인다", () => {
  assert.equal(shouldSpendCredit({ creditBalance: "loading", dbStoryId: STORY }), false);
});

test("🔴 「영영 안 옴」에도 안 쓴다 — 비로그인은 쓸 이용권 자체가 없다", () => {
  assert.equal(shouldSpendCredit({ creditBalance: "unavailable", dbStoryId: STORY }), false);
});

test("🔴 벽과 차감은 **동시에 참이 될 수 없다** — 둘 다 뜨면 결제하고도 한 장이 빠진다", () => {
  const balances = [0, 1, 3, "loading", "unavailable"] as const;
  for (const b of balances) {
    const wall = shouldShowPaywall({ creditBalance: b });
    const spend = shouldSpendCredit({ creditBalance: b, dbStoryId: STORY });
    assert.ok(!(wall && spend), `잔량 ${String(b)} 에서 벽과 차감이 둘 다 참이다`);
  }
});
