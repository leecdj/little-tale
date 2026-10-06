/**
 * Q3 페이월 게이트 계약. 여기서 잠그는 것 다섯:
 *   ① 플래그 OFF면 어떤 q도 게이트되지 않는다(현행 byte-동일 보증)
 *   ② q>=5만 게이트된다 (무료 구간 Q1~Q4 — 2026-10-06 결정 1-A)
 *   ③ 결제 상태를 **직접** 본다 — 소유권 통과 ≠ 결제 통과
 *   ④ [Fix round 1] 판정 불능(정수 아닌 q)은 fail-closed — 무료로 흘려보내지 않는다
 *   ⑤ [Fix round 1 — Finding 1] storyId 없으면 fail-closed — "최근 in-progress 책"으로
 *      폴백해 그 책의 결제 상태를 빌려 쓰지 않는다(실제 우회로였다)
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

test("첫 유료 질문은 5다 — 무료 구간 Q1~Q4", () => {
  // 🔴 편집장 결정 1-A (2026-10-06): 무료는 Q1~Q4, 첫 유료는 Q5.
  assert.equal(CHAT_PAYWALL_FIRST_PAID_Q, 5);
});

test("플래그 OFF면 어떤 q도 게이트되지 않는다", () => {
  for (const q of [1, 3, 4, 7, 10]) {
    assert.equal(isPaidGatedQuestion(q, false), false, `q=${q}가 OFF에서 게이트됐다`);
  }
});

test("플래그 ON이면 q>=5만 게이트된다 — 무료는 Q1~Q4", () => {
  assert.equal(isPaidGatedQuestion(1, true), false);
  assert.equal(isPaidGatedQuestion(3, true), false);
  /* 🔴 경계가 여기다 (2026-10-06 결정 1-A): Q4는 **받을 수 있고**, Q5에서 물어본다.
     종전엔 Q4가 true라 아이가 Q3을 답한 지점에서 바로 벽을 만났다. */
  assert.equal(isPaidGatedQuestion(4, true), false);
  assert.equal(isPaidGatedQuestion(5, true), true);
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

test("[Fix round 1] prewarm 억제: 플래그 ON이면 nextQ>=5를 억제한다", () => {
  assert.equal(isPrewarmSuppressed(1, true), false);
  assert.equal(isPrewarmSuppressed(3, true), false);
  /* 🔴 게이트와 **같은 경계**여야 한다 — 어긋나면 돈 안 낸 턴을 미리 굽거나,
     반대로 받을 수 있는 턴을 조용히 억제해 Q4 낭독이 콜드로 떨어진다. */
  assert.equal(isPrewarmSuppressed(4, true), false);
  assert.equal(isPrewarmSuppressed(5, true), true);
  assert.equal(isPrewarmSuppressed(10, true), true);
});

/*
 * 🔴 **단일 정의 계약** — 게이트와 prewarm 억제가 «같은 상수»를 보는가.
 *
 * 넣은 이유: 경계를 옮길 때 **한 쪽만 고쳐도 위 두 테스트는 따로따로 통과**한다.
 * 이 테스트는 「둘이 같은 자를 쓴다」와 「그 자가 상수다」를 직접 잠근다 —
 * 다음에 경계를 또 옮기면 여기서 먼저 빨개진다.
 */
test("🔴 [단일 정의] 게이트와 prewarm 억제가 정확히 같은 경계를 쓴다", () => {
  for (let q = 1; q <= 12; q += 1) {
    assert.equal(
      isPaidGatedQuestion(q, true),
      isPrewarmSuppressed(q, true),
      `q=${q} — 게이트와 prewarm 억제가 어긋난다`,
    );
    assert.equal(
      isPaidGatedQuestion(q, true),
      q >= CHAT_PAYWALL_FIRST_PAID_Q,
      `q=${q} — 상수가 진실이어야 한다`,
    );
  }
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

test(
  "[Fix round 1 — Finding 1] storyId 없으면 fail-closed다 — 최근 in-progress로 절대 폴백하지 않는다",
  async () => {
    // 🔴 이 테스트가 잠그는 것: storyId 없이 호출됐을 때, 유저가 **다른** 책을 이미 paid로
    // 갖고 있어도(`resolveOwnedStoryId`의 옛 "any" 폴백이 그 책을 골랐을 상황) 통과시키면
    // 안 된다. 그 폴백이 실제 우회로였다(reviewer Finding 1, `chatEntryGate.ts:26` +
    // `storyOwnership.ts:26-28` 조합) — DB row 없는 신규 책이 유저의 오래된 paid 책의
    // 결제 상태를 빌려 쓴다. 이 테스트가 사라지거나 완화되면 그 회귀를 다시 못 잡는다.
    const v = await verifyChatPaid(makeAdmin([UNPAID], PROFILES), "u1", undefined);
    assert.equal(v.ok, false);
    assert.equal(v.ok === false && v.reason, "no-story-id");

    // 핵심 회귀 케이스: 유저가 PAID 책을 갖고 있어도 storyId가 없으면 여전히 막혀야 한다.
    // fail-closed가 없으면(=예전처럼 resolveOwnedStoryId에 위임하면) 이 두 번째 호출이
    // { ok: true }를 돌려준다 — 그게 정확히 Finding 1이 지목한 무료 통과다.
    const v2 = await verifyChatPaid(makeAdmin([PAID], PROFILES), "u1", undefined);
    assert.equal(v2.ok, false);
    assert.equal(v2.ok === false && v2.reason, "no-story-id");
  },
);
