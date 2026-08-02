/**
 * 스토리 소유권 해석 — confirm-payment·create-payment-order 공용.
 *
 * service role 클라이언트는 RLS를 우회하므로 child_profiles.parent_id 필터가
 * 유일한 소유권 경계다. 판정이 두 함수에 복제되면 한쪽만 고쳐 어긋난다(2026-07-30 추출).
 *
 * ⚠️ 의도적으로 supabase-js를 import하지 않는다(구조적 타입만) — 이 파일이 URL import를
 * 가지면 node --test로 도는 _shared 테스트 체인이 깨진다.
 */

interface DbClient {
  // supabase-js 쿼리빌더의 구조적 서브셋 — admin(service role) 클라이언트를 그대로 넘긴다.
  // deno-lint-ignore no-explicit-any
  from: (table: string) => any;
}

export type OwnedStoryResult =
  | { ok: true; storyId: string }
  | { ok: false; httpStatus: number; error: string };

/**
 * storyId가 없을 때 폴백이 고를 후보의 결제 상태. **호출부가 반드시 선언한다**(기본값 없음).
 *
 * 🔴 왜 필수 인자인가 (2026-08-02 감사 ②-3)
 * 옛 폴백은 `status='in-progress'`만 필터해 **paid + in-progress(= 결제 후 배달 중인 정상 상태)**
 * 까지 후보에 넣었다. `confirm-payment`의 mock 분기는 **현 프로덕션 경로**이고, 세션 소실로
 * storyId가 안 실려 오면 이 폴백이 대상을 정한다 — **돈은 A에 냈는데 B가 paid로 마킹되는 창**이었다.
 *
 * 그렇다고 함수에 `unpaid`를 고정할 수는 없다: `generate-story-pages`는 유료 본문 배달 게이트라
 * **paid row를 찾아야 한다.** 한쪽에 맞추면 반대쪽이 조용히 깨지므로, 판정을 함수가 아니라
 * **호출부의 선언**으로 옮겼다. 새 호출부가 생기면 컴파일러가 선택을 강제한다(fail-closed).
 */
export type FallbackPaymentStatus =
  /** 결제 대상 해석 — 이미 산 책을 고르면 안 된다(create-payment-order·confirm-payment) */
  | "unpaid"
  /** 유료 산출물 배달 — 결제된 책을 찾아야 한다(generate-story-pages) */
  | "paid"
  /** 결제와 무관한 해석 — 필터 없음. 고를 때는 왜 무관한지 호출부에 근거를 남긴다 */
  | "any";

/**
 * storyId 있으면 그 row의 소유권 검증, 없으면 유저의 최근 in-progress row 해석.
 *
 * ⚠️ storyId 경로는 **소유권만** 본다 — 결제 상태를 보지 않는다(옵션과 무관).
 * 지목된 책이 이미 paid인지의 판정은 호출부 몫이다(create-payment-order의 409 `already_paid`가
 * 그 자리). 여기서 함께 막으면 그 409가 도달 불가가 되어 이중과금 가드가 죽는다.
 */
export async function resolveOwnedStoryId(
  admin: DbClient,
  userId: string,
  storyId: string | undefined,
  opts: { fallbackPaymentStatus: FallbackPaymentStatus },
): Promise<OwnedStoryResult> {
  const { data: profiles, error: profErr } = await admin
    .from("child_profiles")
    .select("id")
    .eq("parent_id", userId);
  if (profErr) {
    console.error("[storyOwnership] child_profiles lookup failed", profErr);
    return { ok: false, httpStatus: 500, error: "profile lookup failed" };
  }
  const profileIds = ((profiles ?? []) as Array<{ id: string }>).map((p) => p.id);
  if (profileIds.length === 0) {
    return { ok: false, httpStatus: 403, error: "no owned profile" };
  }

  if (storyId) {
    // 소유 아니면 404 — 존재 여부 노출 안 함
    const { data: story, error: sErr } = await admin
      .from("stories")
      .select("id, child_profile_id")
      .eq("id", storyId)
      .maybeSingle();
    if (sErr) {
      console.error("[storyOwnership] story lookup failed", sErr);
      return { ok: false, httpStatus: 500, error: "story lookup failed" };
    }
    if (!story || !profileIds.includes(story.child_profile_id)) {
      return { ok: false, httpStatus: 404, error: "story not found" };
    }
    return { ok: true, storyId: story.id };
  }

  let q = admin
    .from("stories")
    .select("id")
    .in("child_profile_id", profileIds)
    .eq("status", "in-progress");
  // "any"는 필터를 걸지 않는다 — 옛 동작. 나머지는 호출부가 선언한 결제 상태로 좁힌다.
  if (opts.fallbackPaymentStatus !== "any") {
    q = q.eq("payment_status", opts.fallbackPaymentStatus);
  }
  const { data: inprog, error: ipErr } = await q
    .order("last_saved_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ipErr) {
    console.error("[storyOwnership] in-progress lookup failed", ipErr);
    return { ok: false, httpStatus: 500, error: "in-progress lookup failed" };
  }
  if (!inprog) {
    // 후보가 없으면 **조용히 넓히지 않는다** — 넓히는 순간 이 함수가 막으려던 그 사고가 된다.
    return { ok: false, httpStatus: 404, error: "no in-progress story" };
  }
  return { ok: true, storyId: inprog.id };
}
