import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { pingResponse } from "../_shared/pingProbe.ts";
import { guardPaidCall, CHARACTER_IMAGE_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import { extractCharacterAppearance } from "../_shared/pipeline/characterLock.ts";
import { MAX_CHILD_PHOTO_B64, isChildPhotoCharacter, isPhotoVerdict, photoCheckUrl, PHOTO_CHECK_LIMITS } from "../_shared/childPhotoHero.ts";

/**
 * child-photo-hero — 아이 사진(선택) + 고른 모습 → 그 아이 얼굴의 주인공 그림 (2026-10-10, 편집장 승인).
 *
 * 왜 Gemini가 아닌가: Gemini·OpenAI·FLUX 약관이 미성년자 사진을 금지한다. 사진은 **우리 Modal GPU의 오픈 모델**
 * (`infra/modal/photo_hero.py`, Qwen-Image-Edit-2511 · Apache-2.0)로만 보낸다. 이 함수는 엔진 키를 서버에 숨기는 중계다.
 *
 * 🔴 개인정보: 사진은 **어디에도 저장하지 않고 로그에도 남기지 않는다**(요청 본문 로그 0). 그림이 나오면 끝.
 *    외모 추출(Vision)에는 **사진이 아니라 생성된 그림**만 보낸다 — 이후 쪽 그림의 캐릭터 일관성용(절대룰 #8).
 * 비밀: MODAL_PHOTO_HERO_URL · PHOTO_HERO_TOKEN (Supabase secrets) — 없으면 503(기능 꺼짐과 같다).
 * 비용 가드: 캐릭터 초상과 같은 한도(`guardPaidCall` · 계정 축, 없으면 IP).
 *
 * [2026-10-10 미리 그리기] `mode: "base"` — 사진을 고른 순간 ①(기본 주인공)만 그려 **그림**을 돌려준다(앱이 들고 있다).
 *   그리기 요청에 `base`를 같이 보내면 엔진이 ①을 건너뛴다(옷 입히기만 · 웜 ~8초).
 * [2026-10-10 사진 확인] `mode: "check"` — 사진을 고른 직후 엔진의 CPU 확인(`PhotoCheck.check`)으로 중계해
 *   `{ code: ok | no_face | multi_face | too_small | too_dark }`를 돌려준다(GPU 안 깨움 · 저장·로그 없음).
 *   그리기(기본 모드)에서 엔진이 422(얼굴 확인 실패·부적절한 사진)를 주면 같은 코드로 422를 돌려준다 — 앱은 고른 캐릭터로 그린다.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const ping = pingResponse(req);
  if (ping) return ping;

  const json = (payload: unknown, status = 200) =>
    new Response(JSON.stringify(payload), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status });

  try {
    const engineUrl = Deno.env.get("MODAL_PHOTO_HERO_URL");
    const engineToken = Deno.env.get("PHOTO_HERO_TOKEN");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
    if (!engineUrl || !engineToken) return json({ error: "photo hero disabled", code: "photo_hero_disabled" }, 503);

    const input = await req.json().catch(() => null) as { photo?: string; character?: string; characterName?: string; mode?: string; base?: string } | null;

    /* [2026-10-10] «깨우기» — 사진을 고른 순간 GPU 컨테이너를 미리 올린다(콜드 스타트 ~45초를 이름 쓰는 동안 치른다).
       기다리지 않는다: 3초 안에 답이 없어도 Modal은 컨테이너를 계속 올린다. 사진 없음 · 저장 없음. */
    if (input?.mode === "warm") {
      const warmBlocked = await guardPaidCall(req, "img-photo-warm", PHOTO_CHECK_LIMITS, "IMG_PHOTO_WARM_RL");
      if (warmBlocked) return warmBlocked;
      await fetch(engineUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: engineToken, warm: true }),
        signal: AbortSignal.timeout(3000),
      }).catch(() => null);
      return json({ ok: true });
    }
    const photoB64 = typeof input?.photo === "string" ? input.photo.replace(/^data:image\/\w+;base64,/, "") : "";
    const character = input?.character ?? "child";
    if (!photoB64 || photoB64.length > MAX_CHILD_PHOTO_B64) return json({ error: "bad photo", code: "bad_photo" }, 400);

    if (input?.mode === "check") {
      const checkBlocked = await guardPaidCall(req, "img-photo-check", PHOTO_CHECK_LIMITS, "IMG_PHOTO_CHECK_RL");
      if (checkBlocked) return checkBlocked;
      const cres = await fetch(photoCheckUrl(engineUrl, Deno.env.get("MODAL_PHOTO_CHECK_URL")), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: engineToken, photo: photoB64 }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!cres.ok) {
        console.error("[child-photo-hero] check status", cres.status);
        return json({ error: "check failed", code: "check_failed" }, 502);
      }
      const verdict = (await cres.json() as { code?: string })?.code ?? "";
      console.log("[child-photo-hero] check", JSON.stringify({ verdict }));
      return json({ code: isPhotoVerdict(verdict) ? verdict : "ok" });
    }
    const baseOnly = input?.mode === "base";
    if (!baseOnly && !isChildPhotoCharacter(character)) return json({ error: "bad character", code: "bad_character" }, 400);
    /* [2026-10-10] 미리 그린 ①(기본 주인공 그림)을 앱이 들고 오면 엔진이 ①을 건너뛴다. 사진이 아니라 **그림**이다. */
    const baseB64 = typeof input?.base === "string" ? input.base.replace(/^data:image\/\w+;base64,/, "") : "";
    if (baseB64.length > MAX_CHILD_PHOTO_B64) return json({ error: "bad base", code: "bad_photo" }, 400);

    const rlBlocked = await guardPaidCall(req, "img-photo", CHARACTER_IMAGE_LIMITS_DEFAULT, "IMG_PHOTO_RL");
    if (rlBlocked) return rlBlocked;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 150_000); // 콜드 스타트(모델 로딩 ~60초) 포함
    let res: Response;
    try {
      res = await fetch(engineUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(baseOnly
          ? { token: engineToken, photo: photoB64, base_only: true }
          : { token: engineToken, photo: photoB64, character, ...(baseB64 ? { base: baseB64 } : {}) }),
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 422) {
      const detail = (await res.json().catch(() => null) as { detail?: string } | null)?.detail ?? "";
      const code = isPhotoVerdict(detail) ? detail : "rejected";
      console.log("[child-photo-hero] rejected", JSON.stringify({ code }));
      return json({ error: "photo rejected", code }, 422);
    }
    if (!res.ok) {
      console.error("[child-photo-hero] engine status", res.status);
      return json({ error: "engine failed", code: "engine_failed" }, 502);
    }
    if (baseOnly) {
      const b = await res.json() as { base?: string; ms?: number };
      if (!b?.base) return json({ error: "engine empty", code: "engine_failed" }, 502);
      console.log("[child-photo-hero] base", JSON.stringify({ engineMs: b.ms ?? null }));
      return json({ base: `data:image/webp;base64,${b.base}` });
    }
    const out = await res.json() as { image?: string; ms?: number };
    if (!out?.image) return json({ error: "engine empty", code: "engine_failed" }, 502);
    const image = `data:image/webp;base64,${out.image}`;
    const appearance = GEMINI_API_KEY
      ? await extractCharacterAppearance(image, input?.characterName || "주인공", GEMINI_API_KEY).catch((e) => {
          console.error("[CHARACTER_LOCK_LOST] kind=photo_hero", e instanceof Error ? e.message : String(e));
          return null;
        })
      : null;
    console.log("[child-photo-hero] ok", JSON.stringify({ character, engineMs: out.ms ?? null }));
    return json({ image, appearance });
  } catch (e) {
    console.error("[child-photo-hero] error", e instanceof Error ? e.message : String(e));
    return json({ error: "internal", code: "internal" }, 500);
  }
});
