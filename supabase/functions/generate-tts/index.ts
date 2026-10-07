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
 * 캐시 확인은 **정확한 키 하나**로 묻는다 — `list(dir, { search })`로 묻지 않는다.
 *
 * ## 왜 (2026-10-07 실측 — `pg_stat_statements` 4개월 누적)
 * `search`는 **부분 문자열** 매칭이라 색인을 못 쓴다. 그 조회 하나가 DB 실행시간의 90%였고
 * **한 번에 평균 1.8초**였다. 비용 얘기가 아니다 — 아이가 소리를 누르면, 이미 만들어 둔
 * 파일인데도 「있나?」를 찾느라 그만큼 기다린다.
 * `exists()`는 `HEAD /object/<버킷>/<키>` 한 번 = `(bucket_id, name)` 정확 조회다.
 *
 * ## 실패는 미스로 흘린다 (종전과 같다)
 * 정확성은 안전하다 — 같은 스크립트면 같은 키라, 미스가 되면 다시 합성될 뿐 틀린 소리가
 * 나가지 않는다. 없는 파일(404)은 평범한 미스라 조용하고, **그 밖의 실패만** 흔적을 남긴다
 * (조용하면 「원인 모를 합성비 증가」로만 보인다 — 종전 주석의 걱정 그대로다).
 */
async function objectExists(
  supabase: {
    storage: { from: (b: string) => { exists: (k: string) => Promise<{ data: boolean }> } };
  },
  key: string,
  label: string,
): Promise<boolean> {
  try {
    const { data } = await supabase.storage.from(BUCKET).exists(key);
    return data === true;
  } catch (e) {
    console.error(
      `[generate-tts] ${label} cache check failed — treating as miss:`,
      e instanceof Error ? e.message : e,
    );
    return false;
  }
}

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
  bubbleCount: number,
): Promise<number[] | null> {
  const name = `${file}.offsets.json`;
  /* 있는지 따로 묻지 않는다 — **받아 보고 없으면 null**이다. 종전엔 목록을 뒤져 확인한 뒤
     다시 받았는데, 그 확인이 느린 조회였다(objectExists 주석).
     `download()`는 없는 키에 **throw 하지 않는다** — `{ data: null, error }`로 돌아오므로
     바로 아래 `if (!data)`가 받는다(`BlobDownloadBuilder`). 아래 catch가 받는 건 파싱·`text()`
     예외다. 어느 쪽이든 null — 어긋난 오프셋은 없느니만 못하다. */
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
       * 해시와 키가 **같은 문자열**에서 나와야 한다(q9 membership oracle 재발 방지).
       * 이 규율은 `_shared/securitySurface.test.ts`가 소스 검사로 강제한다.
       *
       * 🔴 **`childName`을 넘기지 않는다** (편집장 지시 2026-10-07 — 「이름이 절대로 챗 안에
       *    안 들어가게 하면 이런 문제가 사라지잖아」). 챗 턴 문장에는 아이 이름도 주인공 이름도
       *    안 들어가므로(전수 실측: ko 1,608턴 · en 1,608턴 전건 비종속) 알 필요가 없고, 알면
       *    `script.includes(name)` 이 **챗이 말한 보통 낱말을 이름으로 오인**해 씨딩분 6,084개를
       *    통째로 버리고 그 턴을 무음으로 만든다. 근거·안전 가드는 `turnCacheIdentity` 주석.
       */
      const identity = await turnCacheIdentity(bubbles, { storyId });
      /**
       * 조회는 **전역(씨딩분) → 스토리 스코프(이 이야기가 전에 구운 것)** 순이다.
       * 쓰기는 아래에서 **언제나 스토리 스코프** — 근거는 `turnCacheIdentity` 의 `writeKeyBase` 주석
       * (전역에 쓰는 것은 씨더 하나여야 q9 membership oracle 이 구조적으로 불가능해진다).
       */
      for (const keyBase of [identity.readKeyBase, identity.writeKeyBase]) {
        const slash = keyBase.indexOf("/");
        const dir = keyBase.slice(0, slash);
        const file = keyBase.slice(slash + 1);

        // 씨딩은 mp3, Edge 콜드 경로는 WAV를 쓴다(ADR-0041 §4) — 가벼운 쪽을 **먼저** 묻는다.
        // mp3가 맞으면 wav는 묻지 않는다(정확 조회라 두 번이어도 종전 한 번보다 싸다).
        let hitName: string | null = null;
        for (const ext of ["mp3", "wav"]) {
          if (await objectExists(supabase, `${keyBase}.${ext}`, "turn")) { hitName = `${file}.${ext}`; break; }
        }
        if (hitName) {
          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(`${dir}/${hitName}`);
          return successResponse({
            audioUrl: pub.publicUrl,
            cached: true,
            offsets: await readTurnOffsets(supabase, dir, file, bubbles.length),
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
      const wavKey = `${identity.writeKeyBase}.wav`; // 🔴 전역이 아니다 — 위 주석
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
      if (await objectExists(supabase, qKey, "question")) {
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

    // 1) 캐시 hit? — 정확한 키 하나로 묻는다(objectExists 주석)
    if (await objectExists(supabase, key, "page")) {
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
