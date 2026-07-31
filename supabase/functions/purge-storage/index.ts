import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import {
  selectOrphanPrefixes,
  abandonedCutoff,
  ABANDONED_AFTER_DAYS,
  TTS_GLOBAL_CACHE_PREFIX,
} from "../_shared/purgePlan.ts";

/**
 * purge-storage — 삭제가 도달하지 못한 저장소를 뒤늦게 회수한다.
 *
 * 존재 이유(감사 `docs/audits/2026-07-30-privacy.md`):
 * - **PRV-P0-004**: 유저가 "삭제"를 눌러도 `story-tts`는 남는다. 그 버킷은
 *   `storage.objects` 정책이 0건이라 브라우저가 list/delete를 못 하고,
 *   `deleteStoryEverywhere`가 `deferredToServer`에 쌓아두기만 했다 — **소비자가 0개였다.**
 *   처리방침 제6조가 "그 절차는 현재 준비 중입니다"라고 자인하던 그 절차다.
 * - **PRV-P0-006**: 무기한 보유. 자동 파기 잡이 0건이라 방치된 이야기가 영원히 남는다.
 *
 * 왜 "삭제 시점 호출"이 아니라 **고아 스윕**인가:
 * 삭제 시점에 클라가 이 함수를 부르게 하면 ⑴그 호출이 실패하면 영영 유실되고
 * ⑵이미 쌓인 과거 잔존분은 못 치운다. 고아 스윕은 **DB에 row가 없다**는 사실만으로
 * 판정하므로 과거분까지 한 번에 회수하고, 클라 변경이 0이다.
 *
 * 🚫 **절대 규율**: 전역 공유 캐시 `story-tts/q9/`는 어떤 경우에도 대상이 아니다
 *    (씨딩 코퍼스 1,372건). 판정은 `_shared/purgePlan.ts`가 **fail-closed**로 한다 —
 *    "지우면 안 되는 것을 뺀다"가 아니라 "UUID 모양만 통과시킨다".
 *
 * ⚠️ **기본은 dry-run이다.** 삭제는 되돌릴 수 없다. `{"apply": true}`를 명시해야 지운다.
 *    먼저 dry-run 리포트를 사람이 보고, 숫자가 납득되면 그때 apply한다.
 *
 * 인증: `PURGE_TOKEN` 환경변수와 `X-Purge-Token` 헤더가 일치해야 한다.
 *       토큰이 설정돼 있지 않으면 **동작을 거부한다**(미설정 = 열린 삭제 엔드포인트).
 */

const BUCKET_TTS = "story-tts";

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    // ── 1. 인증 — 미설정이면 거부(fail-closed) ──
    const expected = Deno.env.get("PURGE_TOKEN");
    if (!expected) {
      console.error("purge-storage: PURGE_TOKEN 미설정 — 동작 거부");
      return errorResponse("not configured", 503);
    }
    if (req.headers.get("X-Purge-Token") !== expected) {
      return errorResponse("unauthorized", 401);
    }

    let body: { apply?: boolean; abandonedDays?: number } = {};
    try {
      body = await req.json();
    } catch {
      /* 빈 바디 = dry-run 기본값 */
    }
    const apply = body.apply === true;
    const days = Number.isFinite(body.abandonedDays)
      ? Math.max(1, Number(body.abandonedDays))
      : ABANDONED_AFTER_DAYS;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ── 2. 살아 있는 storyId 집합 ──
    // ⚠️ 전수여야 한다. 일부만 읽고 "없으면 고아"로 판정하면 **살아있는 음성을 지운다.**
    const live = new Set<string>();
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin
        .from("stories")
        .select("id")
        .range(from, from + PAGE - 1);
      if (error) {
        console.error("purge-storage: stories 조회 실패 — 중단(fail-closed)", error);
        return errorResponse("live set incomplete", 500);
      }
      for (const r of data ?? []) live.add(String(r.id).toLowerCase());
      if (!data || data.length < PAGE) break;
    }

    // ── 3. story-tts 최상위 프리픽스 → 고아 선별 ──
    const { data: topLevel, error: listErr } = await admin.storage
      .from(BUCKET_TTS)
      .list("", { limit: 1000 });
    if (listErr) {
      console.error("purge-storage: 버킷 목록 실패", listErr);
      return errorResponse("list failed", 500);
    }
    const names = (topLevel ?? []).map((o) => o.name);
    const orphans = selectOrphanPrefixes(names, live);

    // ── 4. 방치 이야기 (미결제 + 미완성 + 오래됨) ──
    // 🔴 `payment_status='unpaid'` 필수 — paid + in-progress는 **정상 상태**다
    //    (결제 후 배달 중이거나 배달 실패로 고착). 결제한 책을 지우면 안 된다.
    const cutoff = abandonedCutoff(new Date(), days);
    const { data: abandoned, error: abErr } = await admin
      .from("stories")
      .select("id")
      .eq("status", "in-progress")
      .eq("payment_status", "unpaid")
      .lt("updated_at", cutoff.toISOString())
      .limit(500);
    if (abErr) {
      console.error("purge-storage: 방치 조회 실패", abErr);
      return errorResponse("abandoned query failed", 500);
    }
    const abandonedIds = (abandoned ?? []).map((r) => String(r.id));

    // ── 5. 실행 (apply일 때만) ──
    let deletedObjects = 0;
    let deletedRows = 0;
    const errors: string[] = [];

    if (apply) {
      for (const prefix of orphans) {
        const { data: objs, error: e1 } = await admin.storage
          .from(BUCKET_TTS)
          .list(prefix, { limit: 1000 });
        if (e1) {
          errors.push(`list ${prefix}: ${e1.message}`);
          continue;
        }
        const paths = (objs ?? []).map((o) => `${prefix}/${o.name}`);
        if (paths.length === 0) continue;
        const { error: e2 } = await admin.storage.from(BUCKET_TTS).remove(paths);
        if (e2) errors.push(`remove ${prefix}: ${e2.message}`);
        else deletedObjects += paths.length;
      }
      if (abandonedIds.length > 0) {
        // row만 지운다. 그 스토리지는 **다음 회차에 고아로 잡혀** 정리된다 —
        // 한 번에 다 하려다 중간에 실패하면 "row는 없고 파일은 남는" 상태가 되는데,
        // 그건 지금 고치려는 바로 그 상태다.
        const { error: e3 } = await admin.from("stories").delete().in("id", abandonedIds);
        if (e3) errors.push(`delete rows: ${e3.message}`);
        else deletedRows = abandonedIds.length;
      }
    }

    return successResponse({
      mode: apply ? "applied" : "dry-run",
      abandonedAfterDays: days,
      liveStories: live.size,
      protectedPrefix: TTS_GLOBAL_CACHE_PREFIX,
      orphanTtsPrefixes: orphans.length,
      orphanSample: orphans.slice(0, 5),
      abandonedStories: abandonedIds.length,
      abandonedSample: abandonedIds.slice(0, 5),
      deletedObjects,
      deletedRows,
      errors,
    });
  } catch (e) {
    console.error("purge-storage failed", e);
    return errorResponse("internal error", 500);
  }
});
