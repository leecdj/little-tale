import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import {
  generateTtsBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { isPersona, resolveVoice } from "../_shared/tts/personas.ts";
import { ttsCacheKey, normalizeTextForTts, hashTextForCache, hashBubbleWithContext, questionCacheKey } from "../_shared/tts/ttsHelpers.ts";
import { getTtsAdapter, TtsNotConfiguredError } from "../_shared/tts/ttsAdapter.ts";
import { synthPlanForBubble } from "../_shared/tts/emotionForText.ts";
import { globalDayKey, ipWindowKey, storyKey, isRateLimited, resolveLimits } from "../_shared/tts/rateLimit.ts";

const BUCKET = "story-tts";

/**
 * Voice 읽어주기 V1 — text+persona → mp3(Storage 캐싱) → URL.
 * 캐시 hit면 합성 0(비용↓). 제공사 어댑터 미구성 시 501(stub).
 * (구 OpenAI-TTS placeholder 교체 — Phase: voice-readaloud-v1)
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return jsonBadRequest("body: Invalid JSON", [
        { path: "body", message: "Request body must be valid JSON" },
      ]);
    }

    const parsed = generateTtsBodySchema.safeParse(raw);
    if (!parsed.success) return responseFromZodError(parsed.error);
    const { storyId, pageNumber, persona, text, kind, prevText, nextText } = parsed.data;
    if (kind === "page" && !isPersona(persona)) return errorResponse("invalid persona", 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ── 질문 읽어주기(Typecast child 고정, 글로벌 텍스트 해시 캐시) ──
    // 저작 결정론 텍스트(Sprout)는 유저 간 동일 → q2/{hash} 공유로 합성 비용이 코퍼스당 1회로 수렴.
    if (kind === "question") {
      const normQ = normalizeTextForTts(text);
      const normPrev = normalizeTextForTts(prevText ?? "");
      const normNext = normalizeTextForTts(nextText ?? "");
      // 합성 정책 v2 (2026-07-16 청음 확정): whisper=preset+강도 · 그 외 문맥 있으면 smart.
      // smart는 문맥이 소리를 바꾸므로 캐시 해시도 (prev,text,next) 튜플 기준 — 프런트/씨더와 결정성 계약.
      const plan = synthPlanForBubble(normQ, normPrev, normNext);
      const qHash = plan.mode === "smart"
        ? await hashBubbleWithContext(normQ, normPrev, normNext)
        : await hashTextForCache(normQ);
      const qKey = questionCacheKey(qHash); // "q{N}/{hash}.mp3" — 버전 접두사는 ttsHelpers가 관리
      const [qDir, qFile] = qKey.split("/");
      const { data: qListed } = await supabase.storage.from(BUCKET).list(qDir, { search: qFile });
      if (qListed?.some((o) => o.name === qFile)) {
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
        return successResponse({ audioUrl: pub.publicUrl, cached: true });
      }
      // ── 비용 가드(캐시 미스 시에만 = 실제 합성 직전). 캐시 히트는 위에서 이미 반환됨(비용 0). ──
      try {
        const now = new Date();
        const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim() || "unknown";
        const { data: counts, error: rlErr } = await supabase.rpc("increment_tts_counters", {
          p_global: globalDayKey(now),
          p_ip: ipWindowKey(ip, now),
          p_story: storyKey(storyId),
        });
        if (rlErr) {
          console.warn("[generate-tts] rate-limit RPC failed, fail-open:", rlErr.message);
        } else {
          const row = Array.isArray(counts) ? counts[0] : counts;
          const limits = resolveLimits((k) => Deno.env.get(k));
          if (row && isRateLimited(
            { global: row.global_count, ip: row.ip_count, story: row.story_count },
            limits,
          )) {
            console.warn(`[generate-tts] rate limited story=${storyId} ip=${ip} counts=`, row);
            return errorResponse("TTS_RATE_LIMITED", 429);
          }
        }
      } catch (e) {
        console.warn("[generate-tts] rate-limit check threw, fail-open:", e instanceof Error ? e.message : e);
      }

      const qAdapter = getTtsAdapter();
      let qBytes: Uint8Array;
      try {
        // preset과 smart는 discriminated union — promptOverride가 voice 기본 감정을 대체
        const promptOverride = plan.mode === "smart"
          ? {
            emotion_type: "smart",
            ...(plan.previousText ? { previous_text: plan.previousText } : {}),
            ...(plan.nextText ? { next_text: plan.nextText } : {}),
          }
          : {
            emotion_preset: plan.emotion,
            ...(plan.intensity !== undefined ? { emotion_intensity: plan.intensity } : {}),
          };
        qBytes = await qAdapter.synthesize(normQ, resolveVoice("child"), promptOverride);
      } catch (e) {
        if (e instanceof TtsNotConfiguredError) return errorResponse("TTS_NOT_CONFIGURED", 501);
        throw e;
      }
      const { error: qUp } = await supabase.storage.from(BUCKET).upload(qKey, qBytes, {
        contentType: "audio/mpeg", upsert: true,
      });
      if (qUp) throw qUp;
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
      return successResponse({ audioUrl: pub.publicUrl, cached: false });
    }

    // ── 페이지 읽어주기(기존 Typecast 경로) ──
    if (pageNumber === undefined) return errorResponse("pageNumber required for page kind", 400);

    const key = ttsCacheKey(storyId, pageNumber, persona);
    const fileName = key.split("/")[1];

    // 1) 캐시 hit? (search는 substring이라 정확 이름 매칭으로 확정)
    const { data: listed } = await supabase.storage.from(BUCKET).list(storyId, {
      search: fileName,
    });
    if (listed?.some((o) => o.name === fileName)) {
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(key);
      return successResponse({ audioUrl: pub.publicUrl, cached: true });
    }

    // 2) 합성 (현재 stub → 501; 제공사 어댑터 채우면 동작)
    const adapter = getTtsAdapter();
    const voice = resolveVoice(persona);
    let bytes: Uint8Array;
    try {
      bytes = await adapter.synthesize(normalizeTextForTts(text), voice);
    } catch (e) {
      if (e instanceof TtsNotConfiguredError) {
        return errorResponse("TTS_NOT_CONFIGURED", 501);
      }
      throw e;
    }

    // 3) 업로드 + 공개 URL
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(key, bytes, {
      contentType: "audio/mpeg",
      upsert: true,
    });
    if (upErr) throw upErr;
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(key);
    return successResponse({ audioUrl: pub.publicUrl, cached: false });
  } catch (error) {
    console.error("Error in generate-tts function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate TTS",
      500,
    );
  }
});
