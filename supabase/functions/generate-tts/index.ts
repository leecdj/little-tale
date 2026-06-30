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
import { ttsCacheKey, normalizeTextForTts } from "../_shared/tts/ttsHelpers.ts";
import { getTtsAdapter, TtsNotConfiguredError } from "../_shared/tts/ttsAdapter.ts";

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
    const { storyId, pageNumber, persona, text } = parsed.data;
    if (!isPersona(persona)) return errorResponse("invalid persona", 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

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
      bytes = await adapter.synthesize(normalizeTextForTts(text), voice.actorId);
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
