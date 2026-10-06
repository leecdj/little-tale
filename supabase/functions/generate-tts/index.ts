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
import { ttsLanguageForText } from "../_shared/tts/ttsLanguage.ts";
import { ttsCacheKey, normalizeTextForTts, hashTextForCache, hashBubbleWithContext, questionCacheKey, questionAudioKey, isNameBearingText } from "../_shared/tts/ttsHelpers.ts";
import { getTtsAdapter, TtsNotConfiguredError } from "../_shared/tts/ttsAdapter.ts";
import {
  GeminiTtsNoAudioError,
  GeminiTtsNotConfiguredError,
  synthesizeTurn,
  parseTurnOffsets,
  turnCacheIdentity,
} from "../_shared/tts/geminiTurnTts.ts";
import { synthPlanForBubble } from "../_shared/tts/emotionForText.ts";
import { globalDayKey, ipWindowKey, storyKey, isRateLimited, resolveLimits, resolvePageLimits, resolveTurnLimits, clientIpFromXff, type Limits } from "../_shared/tts/rateLimit.ts";

const BUCKET = "story-tts";

/**
 * 턴 오디오 옆에 놓인 버블 경계 오프셋을 읽는다(씨딩이 만든다 — ADR-0041 §5).
 *
 * 없으면 null이고 그게 **정상**이다: Edge 콜드 경로는 정렬(Whisper)을 돌리지 않으므로
 * 오프셋을 만들 수 없다. 프런트가 글자수 비례로 추정한다.
 * 읽기·파싱 실패도 전부 null — 어긋난 오프셋은 없느니만 못하다(parseTurnOffsets 주석).
 */
async function readTurnOffsets(
  supabase: { storage: { from: (b: string) => { download: (k: string) => Promise<{ data: Blob | null }> } } },
  dir: string,
  file: string,
  listed: Array<{ name: string }> | null | undefined,
  bubbleCount: number,
): Promise<number[] | null> {
  const name = `${file}.offsets.json`;
  if (!listed?.some((o) => o.name === name)) return null;
  try {
    const { data } = await supabase.storage.from(BUCKET).download(`${dir}/${name}`);
    if (!data) return null;
    return parseTurnOffsets(JSON.parse(await data.text()), bubbleCount);
  } catch (e) {
    console.error("[generate-tts] turn offsets read failed — 추정으로 폴백:", e instanceof Error ? e.message : e);
    return null;
  }
}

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
    const { storyId, pageNumber, persona, text, kind, prevText, nextText, childName, bubbles } = parsed.data;
    if (kind === "page" && !isPersona(persona)) return errorResponse("invalid persona", 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    /**
     * 합성 직전 비용 가드 — **캐시 미스 경로에서만** 부른다(캐시 히트는 비용 0이라 세지 않는다).
     * 통과면 null, 차단이면 429 Response를 돌려준다.
     *
     * [P0-3] 이 가드는 원래 `kind === "question"` 분기 **안에만** 있어 page 경로가
     * 무인증·무제한이었다. 이제 두 경로가 공용으로 쓰되 **예산은 분리**한다(scope).
     *
     * ⚠️ **fail-closed** — RPC가 실패하면 통과가 아니라 차단이다. fail-open이면
     * 카운터가 죽는 순간 방어도 함께 죽어 "가드가 있다"는 착각만 남는다.
     * 대가: DB 장애 시 읽어주기가 멈춘다(이야기 진행 자체는 영향 없음).
     * 되돌리려면 이 함수의 두 catch/error 분기를 `return null`로 바꾸면 된다.
     */
    const enforceSynthesisRateLimit = async (
      scope: "" | "page" | "turn",
      limits: Limits,
    ): Promise<Response | null> => {
      const now = new Date();
      // [보안 2026-07-28 P1-4] 첫 홉이 아니라 **마지막 홉** — 근거는 clientIpFromXff 주석.
      const ip = clientIpFromXff(req.headers.get("x-forwarded-for"));
      try {
        const { data: counts, error: rlErr } = await supabase.rpc("increment_tts_counters", {
          p_global: globalDayKey(now, scope),
          p_ip: ipWindowKey(ip, now, scope),
          p_story: storyKey(storyId, scope),
        });
        if (rlErr) {
          console.error(`[generate-tts] rate-limit RPC failed, fail-closed (scope=${scope || "q"}):`, rlErr.message);
          return errorResponse("TTS_RATE_LIMIT_UNAVAILABLE", 503);
        }
        const row = Array.isArray(counts) ? counts[0] : counts;
        if (!row) {
          console.error(`[generate-tts] rate-limit RPC returned no row, fail-closed (scope=${scope || "q"})`);
          return errorResponse("TTS_RATE_LIMIT_UNAVAILABLE", 503);
        }
        if (isRateLimited({ global: row.global_count, ip: row.ip_count, story: row.story_count }, limits)) {
          console.warn(`[generate-tts] rate limited scope=${scope || "q"} story=${storyId} ip=${ip} counts=`, row);
          return errorResponse("TTS_RATE_LIMITED", 429);
        }
        return null;
      } catch (e) {
        console.error(
          `[generate-tts] rate-limit check threw, fail-closed (scope=${scope || "q"}):`,
          e instanceof Error ? e.message : e,
        );
        return errorResponse("TTS_RATE_LIMIT_UNAVAILABLE", 503);
      }
    };

    // ── 챗 턴 원테이크(Gemini · ADR-0041) ──────────────────────────────────
    // 버블이 아니라 **턴**이 합성 단위다. Gemini는 호출마다 낭독을 리롤하므로 버블별로
    // 구우면 "버블마다 다른 아이"가 된다. 버블 경계는 씨딩 때 만든 offsets가 알려준다.
    if (kind === "turn") {
      if (!bubbles?.length) return errorResponse("bubbles required for turn kind", 400);
      /**
       * 🔴 `turnCacheIdentity`를 반드시 거친다 — `turnAudioKeyBase`를 직접 부르지 말 것.
       * 해시 입력과 이름 판정이 **같은 문자열**에서 나와야 한다(q9 membership oracle 재발 방지).
       * 이 규율은 `_shared/securitySurface.test.ts`가 소스 검사로 강제한다.
       */
      const identity = await turnCacheIdentity(bubbles, { childName, storyId });

      /**
       * 🔴 **조회는 전역을 먼저 본다 — 아이 이름이 씨딩 코퍼스를 통째로 못 쓰게 만들고 있었다.**
       *
       * `isNameBearingText`는 `script.includes(name)` 이다. 그래서 턴 문장이 아이 이름을
       * **우연히 부분문자열로** 품기만 해도 키가 전역 `t{n}/`에서 스토리 스코프로 옮겨 가고,
       * 씨딩해 둔 6,084개를 **한 개도 못 쓴 채** 매 세션 콜드로 굽는다. 콜드는 대기 상한
       * 8,000ms(`turnAudioWaitCapMs`)를 늘 넘으므로 그 턴은 **확정 무음**이다.
       *
       * 라이브 A/B (2026-10-07, 같은 문장 `"파랑새가 포르르! 하늘에서 길을 알려 줬어! …"`):
       *     아이 이름 "토토"  →  3,825ms · cached=true  · 전역 t2/      → 들린다
       *     아이 이름 "하늘"  → 11,448ms · cached=false · 스토리 스코프 → 🔴 무음
       *
       * 규모: 흔한 아이 이름 49개 중 **12개가 충돌**한다(「하늘」 330턴 · 「소리」 204턴 ·
       * 「노을」 112턴). 턴 문장에 나오는 2자 한글 조각이 **3,282종**이라 어느 이름이든
       * 걸릴 수 있다. 「Q4에서 갑자기 음성이 안 된다」(편집장 2026-10-06)의 결정론적 원인.
       *
       * 🔴 **왜 안전한가**: 전역에는 씨더만 쓰고, 씨더는 이름 쌍 두 벌의 렌더가 **같은** 턴만
       *    올린다 — 전역에 있는 문장은 이름을 바꿔도 안 바뀌는 문장이다. 그것을 서빙하는 것은
       *    어떤 아이에 대해서도 아무것도 말하지 않으므로 q9가 겪은 membership oracle이 성립하지
       *    않는다(그 사고의 전제는 「키가 이름에서 유도된다」였다). **쓰기는 아래에서 여전히
       *    `identity.keyBase`** — 이름에서 나온 문장이 전역에 새로 생기지 않고, 삭제권도 그대로다.
       *    근거 전문은 `turnCacheIdentity`의 `globalKeyBase` 주석.
       *
       * 이름 무관 턴은 두 키가 같으므로 조회가 **한 번**이다(추가 비용 0). 추가 조회는
       * 충돌했을 때만 일어나고, 그때는 8~30초를 버는 자리다.
       */
      const candidates = identity.nameBearing
        ? [identity.globalKeyBase, identity.keyBase]
        : [identity.keyBase];

      for (const keyBase of candidates) {
        const slash = keyBase.indexOf("/");
        const dir = keyBase.slice(0, slash);
        const file = keyBase.slice(slash + 1);

        // list의 search는 **substring**이라 정확 이름 매칭으로 확정한다(page 경로와 같은 규율).
        const { data: listed, error: listErr } = await supabase.storage.from(BUCKET).list(dir, { search: file });
        if (listErr) {
          // 조회 실패는 "미스"로 흘러가 재합성된다(정확성은 안전 — 같은 스크립트면 같은 키).
          // 조용하면 원인 모를 합성비 증가로만 보이므로 흔적을 남긴다.
          console.error("[generate-tts] turn cache list failed — treating as miss:", listErr.message);
        }
        // 씨딩은 mp3, Edge 콜드 경로는 WAV를 쓴다(ADR-0041 §4) — 가벼운 쪽을 먼저 고른다.
        const hit = listed?.find((o) => o.name === `${file}.mp3`) ?? listed?.find((o) => o.name === `${file}.wav`);
        if (hit) {
          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(`${dir}/${hit.name}`);
          return successResponse({
            audioUrl: pub.publicUrl,
            cached: true,
            offsets: await readTurnOffsets(supabase, dir, file, listed, bubbles.length),
          });
        }
      }

      // ── 비용 가드(캐시 미스 시에만 = 실제 합성 직전) ──
      // scope="turn" — 질문·페이지와 **분리된 예산**. 이 경로는 이미지와 지갑을 공유하므로
      // 폭주하면 음성이 아니라 그림 생성이 죽는다(resolveTurnLimits 주석).
      const blocked = await enforceSynthesisRateLimit("turn", resolveTurnLimits((k) => Deno.env.get(k)));
      if (blocked) return blocked;

      let wav: Uint8Array;
      try {
        wav = await synthesizeTurn(Deno.env.get("GEMINI_API_KEY"), identity.script);
      } catch (e) {
        if (e instanceof GeminiTtsNotConfiguredError) return errorResponse("TTS_NOT_CONFIGURED", 501);
        // 안전필터·모델 이상으로 오디오가 안 온 경우. 프런트는 텍스트로 폴백하므로
        // 체인은 안 멈춘다 — 500(우리 버그)과 구분해 502로 낸다.
        if (e instanceof GeminiTtsNoAudioError) return errorResponse("TTS_NO_AUDIO", 502);
        throw e;
      }
      const wavKey = `${identity.keyBase}.wav`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(wavKey, wav, {
        contentType: "audio/wav", upsert: true,
      });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(wavKey);
      // 콜드 경로엔 오프셋이 없다(정렬은 씨딩 때만 돈다) — 프런트가 글자수 비례로 추정한다.
      return successResponse({ audioUrl: pub.publicUrl, cached: false, offsets: null });
    }

    // ── 질문 읽어주기(Typecast child 고정, 글로벌 텍스트 해시 캐시) ──
    // 저작 결정론 텍스트(Sprout)는 유저 간 동일 → q2/{hash} 공유로 합성 비용이 코퍼스당 1회로 수렴.
    if (kind === "question") {
      if (!text) return errorResponse("text required for question kind", 400);
      const normQ = normalizeTextForTts(text);
      const normPrev = normalizeTextForTts(prevText ?? "");
      const normNext = normalizeTextForTts(nextText ?? "");
      // 합성 정책 v2 (2026-07-16 청음 확정): whisper=preset+강도 · 그 외 문맥 있으면 smart.
      // smart는 문맥이 소리를 바꾸므로 캐시 해시도 (prev,text,next) 튜플 기준 — 프런트/씨더와 결정성 계약.
      const plan = synthPlanForBubble(normQ, normPrev, normNext);
      const qHash = plan.mode === "smart"
        ? await hashBubbleWithContext(normQ, normPrev, normNext)
        : await hashTextForCache(normQ);
      // [보안 8단계 P0-4] 아이 실명이 든 문장은 전역 q9/가 아니라 **스토리 스코프**로 간다.
      // 근거는 questionAudioKey 주석(공개 버킷 + 계산 가능한 키 = membership oracle, 삭제 불가).
      // ⚠️ 해시 입력과 **같은 범위**를 검사해야 한다 — smart 해시는 (prev,text,next) 튜플이라
      // 현재 버블에 이름이 없어도 prev/next에 있으면 해시가 이름에 종속된다.
      const nameBearing = isNameBearingText(`${normPrev}\x1f${normQ}\x1f${normNext}`, childName);
      const qKey = questionAudioKey(qHash, { nameBearing, storyId });
      const [qDir, qFile] = qKey.split("/");
      const { data: qListed } = await supabase.storage.from(BUCKET).list(qDir, { search: qFile });
      if (qListed?.some((o) => o.name === qFile)) {
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
        return successResponse({ audioUrl: pub.publicUrl, cached: true });
      }
      // ── 비용 가드(캐시 미스 시에만 = 실제 합성 직전). 캐시 히트는 위에서 이미 반환됨(비용 0). ──
      // 버킷 키는 scope="" — 기존 질문 키와 **byte-동일**이라 누적 카운터가 이어진다.
      const qBlocked = await enforceSynthesisRateLimit("", resolveLimits((k) => Deno.env.get(k)));
      if (qBlocked) return qBlocked;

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
        qBytes = await qAdapter.synthesize(normQ, resolveVoice("child", ttsLanguageForText(normQ)), promptOverride);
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
    if (!text) return errorResponse("text required for page kind", 400);

    // 합성 입력과 캐시 키를 **같은 문자열 하나**에서 유도한다 — 내용 주소화의 전제.
    // (근거·위협모델은 ttsCacheKey 주석. 여기서 갈라지면 보장이 사라진다.)
    const normPage = normalizeTextForTts(text);
    /**
     * 읽어 줄 문장이 어느 말인지는 **그 문장**이 정한다 — 스토리의 language 컬럼이 아니라.
     * 아직 번역 안 된 40권은 language=en이어도 본문이 한국어로 폴백되기 때문이다(ttsLanguage.ts).
     */
    const pageLang = ttsLanguageForText(normPage);
    const key = ttsCacheKey(storyId, pageNumber, persona, await hashTextForCache(normPage), pageLang);
    const fileName = key.split("/")[1];

    // 1) 캐시 hit? (search는 substring이라 정확 이름 매칭으로 확정)
    const { data: listed, error: listErr } = await supabase.storage.from(BUCKET).list(storyId, {
      search: fileName,
    });
    // 조회 실패는 "미스"로 흘러가 재합성된다(정확성은 안전 — 같은 텍스트면 같은 키·같은 음성).
    // 다만 조용하면 **원인 모를 합성비 증가**로만 보이므로 흔적을 남긴다.
    if (listErr) {
      console.error("[generate-tts] page cache list failed — treating as miss:", listErr.message);
    }
    if (listed?.some((o) => o.name === fileName)) {
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(key);
      return successResponse({ audioUrl: pub.publicUrl, cached: true });
    }

    // 1.5) 비용 가드 — [P0-3] 이 경로엔 원래 가드가 **없었다**(무인증·무제한).
    //      캐시 미스 뒤(=실제 합성 직전)라 캐시 히트는 여전히 비용·카운트 0이다.
    //      scope="page" — 질문 예산과 분리된 버킷.
    const pageBlocked = await enforceSynthesisRateLimit("page", resolvePageLimits((k) => Deno.env.get(k)));
    if (pageBlocked) return pageBlocked;

    // 2) 합성 (현재 stub → 501; 제공사 어댑터 채우면 동작)
    const adapter = getTtsAdapter();
    const voice = resolveVoice(persona, pageLang);
    let bytes: Uint8Array;
    try {
      // ⚠️ 키 해시와 **같은 변수**여야 한다(내용 주소화 — ttsCacheKey 주석).
      bytes = await adapter.synthesize(normPage, voice);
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
