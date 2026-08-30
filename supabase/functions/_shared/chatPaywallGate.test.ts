/**
 * Q3 페이월 게이트 계약. 여기서 잠그는 것 넷:
 *   ① 플래그 OFF면 어떤 q도 게이트되지 않는다(현행 byte-동일 보증)
 *   ② q>=4만 게이트된다 (무료 구간 Q1~Q3)
 *   ③ 결제 상태를 **직접** 본다 — 소유권 통과 ≠ 결제 통과
 *   ④ [Fix round 1] 판정 불능(정수 아닌 q)은 fail-closed — 무료로 흘려보내지 않는다
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isPaidGatedQuestion,
  isPrewarmSuppressed,
  verifyChatPaid,
  CHAT_PAYWALL_FIRST_PAID_Q,
} from "./chatPaywallGate.ts";

type Row = { id: string; child_profile_id: string; payment_status: string; status: string };

function makeAdmin(rows: Row[], profiles: Array<{ id: string }>) {
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    let inList: string[] | null = null;
    const builder = {
      select: () => builder,
      order: () => builder,
      limit: () => builder,
      eq(col: string, val: unknown) { filters[col] = val; return builder; },
      in(col: string, vals: string[]) { if (col === "child_profile_id") inList = vals; return builder; },
      maybeSingle() {
        if (table === "child_profiles") return Promise.resolve({ data: null, error: null });
        const matched = rows.filter((r) =>
          (inList === null || inList.includes(r.child_profile_id)) &&
          Object.entries(filters).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v)
        );
        return Promise.resolve({ data: matched[0] ?? null, error: null });
      },
      then(resolve: (v: { data: unknown; error: null }) => unknown) {
        return Promise.resolve({ data: profiles, error: null }).then(resolve);
      },
    };
    return builder;
  };
  return { from } as unknown as Parameters<typeof verifyChatPaid>[0];
}

const PROFILES = [{ id: "p1" }];
const PAID: Row = { id: "s-paid", child_profile_id: "p1", payment_status: "paid", status: "in-progress" };
const UNPAID: Row = { id: "s-unpaid", child_profile_id: "p1", payment_status: "unpaid", status: "in-progress" };

test("첫 유료 질문은 4다", () => {
  assert.equal(CHAT_PAYWALL_FIRST_PAID_Q, 4);
});

test("플래그 OFF면 어떤 q도 게이트되지 않는다", () => {
  for (const q of [1, 3, 4, 7, 10]) {
    assert.equal(isPaidGatedQuestion(q, false), false, `q=${q}가 OFF에서 게이트됐다`);
  }
});

test("플래그 ON이면 q>=4만 게이트된다", () => {
  assert.equal(isPaidGatedQuestion(1, true), false);
  assert.equal(isPaidGatedQuestion(3, true), false);
  assert.equal(isPaidGatedQuestion(4, true), true);
  assert.equal(isPaidGatedQuestion(10, true), true);
});

test("[Fix round 1] 정수가 아닌 q는 fail-closed로 막는다 — 판정 불능을 무료로 흘려보내지 않는다", () => {
  assert.equal(isPaidGatedQuestion(NaN, true), true);
  assert.equal(isPaidGatedQuestion(4.5, true), true);
});

test("[Fix round 1] 플래그 OFF면 정수 아닌 q도 여전히 게이트되지 않는다 — OFF가 항상 이긴다", () => {
  assert.equal(isPaidGatedQuestion(NaN, false), false);
  assert.equal(isPaidGatedQuestion(4.5, false), false);
});

// ── isPrewarmSuppressed — Finding 1: prewarm도 콘텐츠 경로다 ────────────────────
// isPaidGatedQuestion에 위임하는 함수라 값 자체는 위 테스트와 같은 계약을 따르지만,
// 별도로 잠그는 이유는 "이 이름으로 불렸다"는 사실 자체 — 호출부(index.ts)가 이 이름을
// 안 쓰면 story-questions 쪽 배선 테스트가 잡는다(prewarmPaywallWiring.test.ts).
test("[Fix round 1] prewarm 억제: 플래그 OFF면 어떤 nextQ도 억제하지 않는다", () => {
  for (const nextQ of [1, 3, 4, 7, 10]) {
    assert.equal(isPrewarmSuppressed(nextQ, false), false, `nextQ=${nextQ}가 OFF에서 억제됐다`);
  }
});

test("[Fix round 1] prewarm 억제: 플래그 ON이면 nextQ>=4를 억제한다", () => {
  assert.equal(isPrewarmSuppressed(1, true), false);
  assert.equal(isPrewarmSuppressed(3, true), false);
  assert.equal(isPrewarmSuppressed(4, true), true);
  assert.equal(isPrewarmSuppressed(10, true), true);
});

test("결제된 책이면 통과한다", async () => {
  const v = await verifyChatPaid(makeAdmin([PAID], PROFILES), "u1", "s-paid");
  assert.deepEqual(v, { ok: true });
});

test("소유는 맞지만 미결제면 막는다 — 소유권 통과 ≠ 결제 통과", async () => {
  const v = await verifyChatPaid(makeAdmin([UNPAID], PROFILES), "u1", "s-unpaid");
  assert.equal(v.ok, false);
  assert.equal(v.ok === false && v.reason, "unpaid");
});

test("남의 책이면 미결제와 같은 결과를 준다 — 존재를 노출하지 않는다", async () => {
  const other: Row = { id: "s-other", child_profile_id: "p-other", payment_status: "paid", status: "in-progress" };
  const v = await verifyChatPaid(makeAdmin([other], PROFILES), "u1", "s-other");
  assert.equal(v.ok, false);
});

test("storyId 없으면 최근 in-progress로 폴백하고 그 책의 결제 상태를 본다", async () => {
  const v = await verifyChatPaid(makeAdmin([UNPAID], PROFILES), "u1", undefined);
  assert.equal(v.ok, false);
  const v2 = await verifyChatPaid(makeAdmin([PAID], PROFILES), "u1", undefined);
  assert.deepEqual(v2, { ok: true });
});
