/**
 * storyOwnership — storyId 없이 "최신 in-progress row"를 고르는 폴백의 계약.
 *
 * 🔴 왜 생겼나 (2026-08-02 감사 ②-3, 위험도 1위)
 * 이 파일에는 **테스트가 0건이었다.** 그 사이 폴백 쿼리가 `status='in-progress'`만 필터하고
 * `payment_status`는 보지 않아, **결제가 끝난 책(paid + in-progress = 배달 중인 정상 상태)이
 * 결제 대상 후보로 섞여 들어왔다.** `confirm-payment`의 mock 분기는 **현 프로덕션 경로**이고
 * (`TOSS_SECRET_KEY` 부재), 세션 소실로 storyId가 안 실려 오면 이 폴백이 대상을 정한다 —
 * 즉 **돈은 책 A에 냈는데 책 B가 paid로 마킹되는 창**이 실재했다.
 *
 * 그렇다고 일괄로 `unpaid`를 걸 수는 없다: `generate-story-pages`는 **유료 본문 배달** 게이트라
 * 오히려 **paid row를 찾아야 한다**. 그래서 필터를 함수에 고정하지 않고 **호출부가 의도를
 * 선언**하게 만들었고(필수 인자), 이 파일이 그 계약을 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveOwnedStoryId } from "./storyOwnership.ts";

type Row = { id: string; child_profile_id: string; payment_status: string; status: string };

/**
 * supabase-js 쿼리빌더의 최소 재현. `.eq()`가 쌓은 필터를 실제로 적용해야
 * "필터를 안 건다"가 테스트를 통과하지 못한다(통과만 하는 가드 금지).
 */
function makeAdmin(rows: Row[], profiles: Array<{ id: string }>) {
  const calls: Record<string, unknown>[] = [];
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
        calls.push({ table, ...filters });
        if (table === "child_profiles") return Promise.resolve({ data: null, error: null });
        const matched = rows.filter((r) =>
          (inList === null || inList.includes(r.child_profile_id)) &&
          Object.entries(filters).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v)
        );
        return Promise.resolve({ data: matched[0] ?? null, error: null });
      },
      then(resolve: (v: { data: unknown; error: null }) => unknown) {
        // child_profiles 조회는 maybeSingle 없이 await된다
        return Promise.resolve({ data: profiles, error: null }).then(resolve);
      },
    };
    return builder;
  };
  return { admin: { from } as unknown as Parameters<typeof resolveOwnedStoryId>[0], calls };
}

const PROFILES = [{ id: "p1" }];
const PAID: Row = { id: "story-paid", child_profile_id: "p1", payment_status: "paid", status: "in-progress" };
const UNPAID: Row = { id: "story-unpaid", child_profile_id: "p1", payment_status: "unpaid", status: "in-progress" };

test("결제 대상 해석(unpaid)은 이미 결제된 책을 고르지 않는다 — 실사고 축", async () => {
  // paid를 먼저 둬서, 필터가 없으면 paid가 뽑히도록 배열 순서를 잡는다.
  const { admin } = makeAdmin([PAID, UNPAID], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", undefined, { fallbackPaymentStatus: "unpaid" });
  assert.equal(r.ok, true);
  assert.equal((r as { storyId: string }).storyId, "story-unpaid");
});

test("음성 대조 — 필터를 'any'로 두면 paid가 뽑힌다(즉 위 테스트는 필터 때문에 통과한 것)", async () => {
  const { admin } = makeAdmin([PAID, UNPAID], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", undefined, { fallbackPaymentStatus: "any" });
  assert.equal(r.ok, true);
  assert.equal((r as { storyId: string }).storyId, "story-paid");
});

test("유료 본문 배달(paid)은 결제된 책을 고른다 — unpaid 일괄 적용이 깨뜨렸을 경로", async () => {
  const { admin } = makeAdmin([UNPAID, PAID], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", undefined, { fallbackPaymentStatus: "paid" });
  assert.equal(r.ok, true);
  assert.equal((r as { storyId: string }).storyId, "story-paid");
});

test("unpaid 후보가 없으면 404 — 결제된 책으로 조용히 폴백하지 않는다", async () => {
  const { admin } = makeAdmin([PAID], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", undefined, { fallbackPaymentStatus: "unpaid" });
  assert.equal(r.ok, false);
  assert.equal((r as { httpStatus: number }).httpStatus, 404);
});

test("storyId가 있으면 폴백 필터와 무관하게 그 책 — 소유권만 본다", async () => {
  // paid 책을 id로 지목했는데 의도가 unpaid여도, id 경로는 소유권 검증만 하고 통과시킨다.
  // (결제 여부 판정은 호출부 몫 — create-payment-order의 409 already_paid가 그 자리다.)
  const { admin } = makeAdmin([PAID, UNPAID], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", "story-paid", { fallbackPaymentStatus: "unpaid" });
  assert.equal(r.ok, true);
  assert.equal((r as { storyId: string }).storyId, "story-paid");
});

test("남의 책은 id로 지목해도 404 — 존재 여부를 노출하지 않는다", async () => {
  const OTHER: Row = { id: "story-other", child_profile_id: "p-other", payment_status: "unpaid", status: "in-progress" };
  const { admin } = makeAdmin([OTHER], PROFILES);
  const r = await resolveOwnedStoryId(admin, "u1", "story-other", { fallbackPaymentStatus: "unpaid" });
  assert.equal(r.ok, false);
  assert.equal((r as { httpStatus: number }).httpStatus, 404);
});
