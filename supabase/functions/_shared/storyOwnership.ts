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
 * storyId 있으면 그 row의 소유권 검증, 없으면 유저의 최근 in-progress row 해석.
 * (구 confirm-payment 인라인 로직 그대로 — 응답 status·문구 불변.)
 */
export async function resolveOwnedStoryId(
  admin: DbClient,
  userId: string,
  storyId?: string,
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

  const { data: inprog, error: ipErr } = await admin
    .from("stories")
    .select("id")
    .in("child_profile_id", profileIds)
    .eq("status", "in-progress")
    .order("last_saved_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ipErr) {
    console.error("[storyOwnership] in-progress lookup failed", ipErr);
    return { ok: false, httpStatus: 500, error: "in-progress lookup failed" };
  }
  if (!inprog) {
    return { ok: false, httpStatus: 404, error: "no in-progress story" };
  }
  return { ok: true, storyId: inprog.id };
}
