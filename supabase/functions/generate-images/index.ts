import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/constants.ts";
import { pingResponse } from "../_shared/pingProbe.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { requiresPaidGate } from "../_shared/paymentGate.ts";
import { guardPaidCallSuccessAxis, IMAGE_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import { 
  buildCoverImagePrompt,
  buildPageImagePrompt 
} from "../_shared/prompts/index.ts";
import type { MainCharacter, ImageStoryBible } from "../_shared/types.ts";
import type { HelperAnchor, SceneSpecForPrompt } from "../_shared/prompts/image.ts";
import { normalizeStoryTheme } from "../_shared/worldBuilding.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { resolveReferenceImageInlinePart } from "../_shared/referenceImageForGemini.ts";
import { buildImageGenerationConfig } from "../_shared/prompts/imageGenerationConfig.ts";
import {
  GEMINI_SAFETY_SETTINGS,
  detectSafetyBlock,
  safetyBlockedError,
  isSafetyBlockedError,
} from "../_shared/geminiSafety.ts";
import {
  getImageModelUrl,
  PAGE_MODEL_PRIMARY,
  FALLBACK_MODEL,
} from "../_shared/imageModels.ts";
import {
  CROSS_PROVIDER_IMAGE_MODEL,
  crossProviderAvailable,
  crossProviderSizeFor,
  generateImageCrossProvider,
} from "../_shared/imageCrossProvider.ts";
import { isValidSceneSpec } from "../_shared/prompts/companionSceneSpec.ts";
import { logCtx } from "../_shared/logCtx.ts";

/**
 * 안전 차단 후 **딱 한 번** 붙이는 순화 지시. (CS-P0-001)
 *
 * ## 왜 재시도가 아니라 순화인가
 * 같은 프롬프트를 다시 쏘는 것은 "같은 질문을 반복해 언젠가 다른 답을 받는" 일이라
 * 안전장치를 뚫는 도구가 된다. 순화는 **다른 질문**이다 — 위험 요소를 빼는 방향이므로
 * 진짜 부적절한 프롬프트는 순화해도 통과하지 못하고, **오차단된 정상 장면만 되살아난다.**
 *
 * ## 왜 필요한가
 * 이 제품의 이야기에는 정상적인 위기 비트가 있다(어두운 동굴·늑대·길 잃음 — `geminiSafety.ts`가
 * 임계값을 최고로 조이지 않는 이유와 같다). 필터가 그걸 헛짚으면 아이는 이유도 모른 채
 * 그림 없는 페이지를 본다. 순화 1회가 그 대부분을 회수한다.
 *
 * ⚠️ 장면 묘사만 부드럽게 만들고 **캐릭터·배경 동일성은 명시적으로 유지**시킨다 —
 *    여기서 캐릭터가 달라지면 절대룰 #8(일관성)을 우리 손으로 깨는 셈이다.
 */
const SAFETY_SOFTEN_NOTE = `
SAFETY RETRY (the previous attempt was refused by the safety filter):
- Redraw the SAME scene with the SAME characters, outfits and setting. Do not change who is in it.
- Soften only the mood: bright even daylight, calm friendly facial expressions, relaxed body language.
- Remove any darkness, shadow, menace, chase, injury, or threatening posture. No teeth bared, no looming figures.
- If a character was worried or scared, show gentle concern instead.
- Keep it unmistakably a warm children's picture-book illustration for ages 4-8.
`.trim();

function toSafeMainCharacter(character: unknown): MainCharacter {
  const c = character as MainCharacter | undefined;
  if (c && typeof c === "object" && typeof c.name === "string" && c.name.length > 0) {
    return {
      ...c,
      description:
        c.description ||
        "A friendly child character in a warm illustrated children's storybook.",
      personality: c.personality || "kind and curious",
    };
  }
  return {
    name: c?.name || "주인공",
    description:
      c?.description ||
      "A friendly child character in a warm illustrated children's storybook.",
    personality: c?.personality || "kind and curious",
    type: c?.type,
    characterType: c?.characterType,
    species: c?.species,
    speciesKo: c?.speciesKo,
    customTypeDescription: c?.customTypeDescription,
  };
}

serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // 🔴 외부 감시용 생존 신호. `req.json()`보다 **먼저**여야 한다(pingProbe.ts 불변식).
  const ping = pingResponse(req);
  if (ping) return ping;

  try {
    const body = await req.json();
    const {
      type,
      character,
      theme,
      finalTitle,
      coverSceneDescription,
      pageNumber,
      pageSceneDescription,
      referenceImageUrl,
      storyBible,
      /** 클라이언트가 따로 보내는 캐릭터 생성 초상 data URL (권장) */
      referenceImageDataUrl,
      /** 요약용 storyBible과 별도 — 시각 앵커(visualAnchor·초상) 전용 */
      visualAnchorBible,
      /** 책 전체 단일 세팅(배경) — 결정론 소스, 이미지 프롬프트 하드 앵커용 */
      setting,
      /** [Track2 1b] helper(조연 1호) 앵커 + 참조초상 — optional, 미전달 시 현행 동작 */
      helperAnchor,
      helperReferenceImageUrl,
      helperReferenceImageDataUrl,
      /** [Track2 증분2] helpee — 3참조 측정 통과(2026-07-11), helper와 동시 첨부 허용 */
      helpeeAnchor,
      helpeeReferenceImageUrl,
      helpeeReferenceImageDataUrl,
      /** [SceneSpec] 페이지별 구조화 장면 — optional, 미전달/구형 클라이언트 시 현행(산문) 폴백 */
      sceneSpec,
      /** 서버측 결제 게이트용 — 유료 페이지(3~) 이미지 요청 시 필수 */
      storyId,
    } = body;

    // [OBS-P0-004] 이 함수의 로그에 어느 책인지를 붙인다 — "그림이 안 나와요" 문의를
    // 그 책 하나로 좁히는 유일한 수단이다. 접두어가 이미 있던 줄부터 옮겼고,
    // 나머지 13줄(접두어 없음)은 점진 이관한다 — 한 번에 다 바꾸면 diff가 검토 불가능해진다.
    const l = logCtx("generate-images", storyId);

    // 익명 퍼널 카운터(F4) — 표지는 미리보기 진입 시 스토리당 1회 생성되므로
    // "미리보기 도달" 근사 지표로 쓴다. PII 없음(단계명만).
    if (type === "cover") skipFunnel || bumpFunnel("preview_cover_requested");

    // [보안 2026-07-28 P1-2] pageNumber 형식 검증 — 이 함수는 zod를 안 써서 여기가 유일한 경계다.
    // `"7x"` 같은 비정수를 보내면 requiresPaidGate의 구 fail-open을 타고 유료 삽화가 무료로 나갔다.
    // (게이트 자체도 fail-closed로 뒤집었으나, 경계에서 400으로 끊는 게 진단에 낫다.)
    if (type === "page" && !Number.isInteger(Number(pageNumber))) {
      return new Response(
        JSON.stringify({ error: "pageNumber must be an integer", code: "invalid_page_number" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── 서버측 결제 게이트 (P1, fail-closed) ──
    // 유료 페이지(pageNumber > FREE_PREVIEW_PAGES) 이미지는 storyId 필수 +
    // stories.payment_status='paid' 확인. cover·무료 미리보기 구간·초상 경로는 무검증(무료 퍼널 — 절대룰 #6).
    if (requiresPaidGate(type, pageNumber)) {
      const paidError = (msg: string) =>
        new Response(
          JSON.stringify({ error: msg }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      if (typeof storyId !== "string" || storyId.length < 8) {
        return paidError("storyId required for paid page images");
      }
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!supabaseUrl || !serviceKey) {
        l.error("paid gate: service role env missing — fail closed");
        return paidError("payment gate unavailable");
      }
      // [보안 2026-07-28 P1-1] 호출자-리소스 결합. 이전에는 "이 storyId가 paid인가"만 물어서
      // paid storyId 하나가 **범용 게이트 토큰**이었다 — 1회 결제로 이후 모든 책의 유료 삽화를
      // 무제한 생성할 수 있었고, `/preview/:id` URL이 공유되면 남의 storyId로도 가능했다.
      // 이제 confirm-payment(:51-98)와 동일하게 child_profiles.parent_id로 소유권을 대조한다.
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anonKey) {
        l.error("paid gate: anon key missing — fail closed");
        return paidError("payment gate unavailable");
      }
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      if (userErr || !user) {
        // 무료 구간은 여기 도달하지 않는다(절대룰 #6) — 유료 페이지만 신원을 요구한다.
        l.warn("paid gate: no valid session for paid page");
        return paidError("authentication required for paid page images");
      }

      const admin = createClient(supabaseUrl, serviceKey);
      const { data: story, error: gateErr } = await admin
        .from("stories")
        .select("payment_status, child_profile_id")
        .eq("id", storyId)
        .maybeSingle();
      if (gateErr) {
        l.error("paid gate query failed — fail closed", gateErr);
        return paidError("payment check failed");
      }
      if (!story || story.payment_status !== "paid") {
        l.warn(`paid gate blocked page ${pageNumber} (story ${storyId} not paid)`);
        return paidError("payment required");
      }

      const { data: profiles, error: profErr } = await admin
        .from("child_profiles")
        .select("id")
        .eq("parent_id", user.id);
      if (profErr) {
        l.error("paid gate: child_profiles lookup failed — fail closed", profErr);
        return paidError("ownership check failed");
      }
      const ownsStory = (profiles ?? []).some((p) => p.id === story.child_profile_id);
      if (!ownsStory) {
        // 소유 여부를 드러내지 않도록 미결제와 같은 응답을 준다(confirm-payment의 404 은닉과 같은 취지).
        l.warn(`paid gate blocked: caller does not own story ${storyId}`);
        return paidError("payment required");
      }
    }

    // ── 비용 가드 [P0-1] — Gemini 호출 직전. 무인증 도달 가능 + 건당 실과금.
    //    위 결제 게이트는 **유료 페이지만** 막는다(`requiresPaidGate`가 type!=="page"와
    //    무료 구간을 통과시킴) — 표지·초상은 무제한 생성 경로가 열려 있었다.
    //    Google Cloud 예산은 기본이 "알림"이지 차단이 아니라, 실질 방어선은 여기다.
    // [성공 축 2026-08-02] storyId 예산은 시도가 아니라 **성공(과금)**을 센다 — 외부 장애 중
    //   재시도가 책의 60장 예산을 태워 영구 429가 되던 결함의 수정(rateLimit.ts 상단 설계 주석).
    //   global·ip 축은 그대로 시도 기준(지갑·DoS 백스톱).
    const rl = await guardPaidCallSuccessAxis(
      req,
      "img",
      IMAGE_LIMITS_DEFAULT,
      "IMG_RL",
      typeof storyId === "string" ? storyId : undefined,
    );
    if (rl.blocked) return rl.blocked;

    const imageStoryBible = visualAnchorBible ?? storyBible;
    const bookSetting = typeof setting === "string" && setting.trim() ? setting.trim() : undefined;
    const safeHelperAnchor =
      helperAnchor && typeof helperAnchor.name === "string" && helperAnchor.name.trim()
        ? (helperAnchor as HelperAnchor)
        : undefined;
    const safeHelpeeAnchor =
      helpeeAnchor && typeof helpeeAnchor.name === "string" && helpeeAnchor.name.trim()
        ? (helpeeAnchor as HelperAnchor)
        : undefined;
    // [SceneSpec] 형태 검증(all-or-nothing 게이트·rationale은 isValidSceneSpec 정의부 참조) —
    // 실패 시 undefined(=현행 산문 SCENE FOR THIS PAGE 폴백).
    const safeSceneSpec = isValidSceneSpec(sceneSpec)
      ? (sceneSpec as SceneSpecForPrompt)
      : undefined;

    console.log(
      `Generating ${type} image`,
      type === "page" ? `for page ${pageNumber}` : "",
      imageStoryBible ? "(with Story Bible)" : "",
      referenceImageDataUrl ? "+inlineData" : "",
    );
    
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured");
    }
    // [3단 폴백 2026-08-30] **다른 지갑**. 없으면 조용히 2단까지만 돈다 —
    //   시크릿 주입이 배포보다 늦어도 회귀가 0이 되도록 던지지 않는다.
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    const storyTheme = normalizeStoryTheme(typeof theme === "string" ? theme : undefined);

    const inlineRef = await resolveReferenceImageInlinePart({
      referenceImageDataUrl,
      referenceImageUrl,
      storyBible: imageStoryBible,
    });
    const attachedPortrait = !!inlineRef;

    // [Track2 1b] helper 참조초상 — 페이지 전용, 실패/미전달 시 null(현행 폴백).
    const helperInlineRef =
      type === "page" && (helperReferenceImageDataUrl || helperReferenceImageUrl)
        ? await resolveReferenceImageInlinePart({
            referenceImageDataUrl: helperReferenceImageDataUrl,
            referenceImageUrl: helperReferenceImageUrl,
            storyBible: undefined,
          })
        : null;
    const helpeeInlineRef =
      type === "page" && (helpeeReferenceImageDataUrl || helpeeReferenceImageUrl)
        ? await resolveReferenceImageInlinePart({
            referenceImageDataUrl: helpeeReferenceImageDataUrl,
            referenceImageUrl: helpeeReferenceImageUrl,
            storyBible: undefined,
          })
        : null;

    if (type === "page" && !attachedPortrait) {
      console.warn(
        `[generate-images] page ${pageNumber}: NO reference portrait attached — ` +
        `character consistency will rely on text lock only. ` +
        `(referenceImageDataUrl present: ${!!referenceImageDataUrl}, referenceImageUrl present: ${!!referenceImageUrl})`,
      );
    }

    let prompt: string;
    if (type === "cover") {
      if (!coverSceneDescription || !finalTitle) {
        throw new Error("Cover requires: coverSceneDescription and finalTitle");
      }
      prompt = buildCoverImagePrompt(
        toSafeMainCharacter(character),
        storyTheme,
        finalTitle,
        coverSceneDescription,
        imageStoryBible as ImageStoryBible | undefined,
        { attachedReferencePortrait: attachedPortrait, setting: bookSetting },
      );
    } else if (type === "page") {
      if (!pageNumber || !pageSceneDescription) {
        throw new Error("Page requires: pageNumber and pageSceneDescription");
      }
      const refUrlForText =
        attachedPortrait
          ? undefined
          : (referenceImageUrl || (imageStoryBible as ImageStoryBible | undefined)?.visualAnchor?.selectedImageUrl);
      prompt = buildPageImagePrompt(
        toSafeMainCharacter(character),
        pageNumber,
        pageSceneDescription,
        typeof refUrlForText === "string" ? refUrlForText : undefined,
        imageStoryBible as ImageStoryBible | undefined,
        {
          attachedReferencePortrait: attachedPortrait,
          theme: storyTheme,
          setting: bookSetting,
          helperAnchor: safeHelperAnchor,
          helperReferenceAttached: !!helperInlineRef,
          helpeeAnchor: safeHelpeeAnchor,
          helpeeReferenceAttached: !!helpeeInlineRef,
          sceneSpec: safeSceneSpec,
        },
      );
    } else {
      throw new Error("Invalid type. Must be 'cover' or 'page'");
    }

    console.log("Image prompt length:", prompt.length, "inlineRef:", attachedPortrait);

    const baseParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (inlineRef) {
      baseParts.push(inlineRef);
    }
    if (helperInlineRef) {
      baseParts.push(helperInlineRef);
    }
    if (helpeeInlineRef) {
      baseParts.push(helpeeInlineRef); // 순서 고정: [주인공, helper?, helpee?, text]
    }
    const callGeminiImageAPI = async (
      model: typeof PAGE_MODEL_PRIMARY | typeof FALLBACK_MODEL,
      softenNote?: string,
    ): Promise<string> => {
      console.log(
        `Generating image with model: ${model} (page=${pageNumber ?? type})${softenNote ? " [순화 재시도]" : ""}`,
      );
      // 참조 초상은 그대로 두고 **텍스트 파트만** 교체한다 — 순화는 장면 묘사의 문제이지
      // 캐릭터 일관성의 문제가 아니다(절대룰 #8 경로를 건드리지 않는다).
      const userParts = [...baseParts, { text: softenNote ? `${prompt}\n\n${softenNote}` : prompt }];

      const response = await fetchWithRetry(
        getImageModelUrl(model),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY,
          },
          timeoutMs: 45_000,
          maxRetries: 0, // 빠른 실패 → 모델 fallback. (프런트 PreviewStory에 자체 재시도 있음. 백엔드 재시도 누적 시 함수 리소스 한도 초과(546) 위험)
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: userParts,
              },
            ],
            generationConfig: buildImageGenerationConfig(type === "cover" ? "cover" : "page"),
            // [보안 6단계 P0-5] 안전 설정 명시 — 기본값 암묵 의존 제거. 근거는 geminiSafety.ts
            safetySettings: GEMINI_SAFETY_SETTINGS,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Gemini Images API error (${model}):`, response.status, errorText);
        throw new Error(`HTTP ${response.status}: ${errorText.slice(0, 200)}`);
      }

      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const inline = Array.isArray(parts)
        ? parts.find((p: any) => p?.inlineData?.data || p?.inline_data?.data)
        : undefined;
      const b64: string | undefined =
        inline?.inlineData?.data || inline?.inline_data?.data;
      const mime: string =
        inline?.inlineData?.mimeType ||
        inline?.inline_data?.mime_type ||
        "image/png";

      if (!b64 || typeof b64 !== "string") {
        // [보안 6단계 P0-5] 안전 차단과 일반 실패를 구분한다. 이전에는 둘 다 "No image generated"로
        // 뭉뚱그려져 ①부적절 요청 유입을 운영자가 알 수 없고 ②모델 장애와 섞여 진단이 불가능했다.
        const safety = detectSafetyBlock(data);
        if (safety.blocked) {
          l.warn(`SAFETY BLOCK (${model}) stage=${safety.stage} reason=${safety.reason}`);
          throw safetyBlockedError(safety.reason);
        }
        console.error(`No inline image in response (${model}):`, JSON.stringify(data).substring(0, 500));
        throw new Error("No image generated");
      }

      // [2026-08-13] full-bleed 크롭은 **브라우저로 이관**했다(`src/lib/fullBleedCrop.ts`).
      // 여기서 하던 imagescript(WASM)가 모듈 로드 중 죽으면서 이 함수 전체를 사망시켰고
      // (`docs/history/incidents/2026-08-13-…`), 동적 import로 막은 뒤에도 크롭 자체는 계속
      // 실패해 프로덕션 표본 3/3에 흰 액자가 남았다.
      // 판정 로직(`imageBorderDetect.ts`)은 그대로 쓰되 픽셀을 Canvas에서 읽는다 —
      // 브라우저엔 성숙한 디코더가 이미 있어 외부 라이브러리가 필요 없다.
      const fullBleedB64 = b64;
      console.log(`Image generated successfully with ${model}`);
      return `data:image/png;base64,${fullBleedB64}`;
    };

    /**
     * 3단 폴백 — **다른 제공사**. 왜·무엇을 감수했는지는 `_shared/imageCrossProvider.ts` 헤더.
     *
     * 프롬프트는 그대로 쓴다. 이 제공사는 「준 것만 그리는」 성질이라 배경 서술이 필수인데,
     * 우리 페이지 프롬프트는 `sceneSpec`의 FIXED SCENERY를 이미 갖고 있다(720/720쪽).
     * 참조 초상도 그대로 넘긴다 — `baseParts`는 [주인공, helper?, helpee?] 순서로 고정돼 있고
     * 그 순서가 곧 이 API의 `image[]` 순서가 된다.
     */
    const callCrossProviderImageAPI = async (): Promise<string> => {
      const refs = baseParts
        .filter((p): p is { inlineData: { mimeType: string; data: string } } => "inlineData" in p)
        .map((p) => p.inlineData);
      console.log(
        `Generating image with cross-provider ${CROSS_PROVIDER_IMAGE_MODEL} (page=${pageNumber ?? type}, refs=${refs.length})`,
      );
      const url = await generateImageCrossProvider({
        prompt,
        // 화면비는 Gemini 경로와 **같은 출처**에서 읽는다 — 여기서 규격을 새로 쓰면
        // 다음에 화면비를 바꿀 때 폴백만 조용히 어긋난다.
        size: crossProviderSizeFor(
          buildImageGenerationConfig(type === "cover" ? "cover" : "page").imageConfig.aspectRatio,
        ),
        apiKey: OPENAI_API_KEY as string,
        references: refs,
      });
      console.log(`Image generated successfully with ${CROSS_PROVIDER_IMAGE_MODEL}`);
      return url;
    };

    let imageUrl: string;
    // [원가 계측 2026-08-30] **어느 단이 그렸는지** 기록한다. 세 단의 단가가 전부 다르고
    //   (LITE 50원 · FLASH 97원 · 교차 제공자 ~34원), 이 비율을 모르면 «장당 50원»이
    //   폴백 0% 가정 위에만 선다. 계기판 쿼리는 `docs/DASHBOARD.md` ②-0.
    let usedTier: "primary" | "fallback" | "xprov" = "primary";
    try {
      imageUrl = await callGeminiImageAPI(PAGE_MODEL_PRIMARY);
    } catch (primaryError) {
      // [CS-P0-001] 안전 차단은 **같은 프롬프트 재시도 금지 클래스**다. 모델이 "이건 위험하다"고
      // 판정한 것을 일시적 장애처럼 다시 쏘면 신호를 무시하는 것이고, 생성이 확률적이라
      // 재시도가 많을수록 언젠가 통과할 수 있다(= 차단 우회 구조).
      // (2026-08-30까지는 FALLBACK_MODEL이 PRIMARY와 **같은 모델**이라 그 재호출이 우회조차
      //  아닌 중복 과금이기도 했다. 지금은 갈렸지만 — 안전 차단에 폴백을 태우지 않는 이유는
      //  과금이 아니라 **판정 신호를 무시하지 않는다**는 위 원칙 자체다.)
      //
      // 그러나 **아무것도 안 하면 오차단(false-refusal)이 곧 빈 페이지**가 된다. 이 제품의
      // 이야기에는 정상적인 위기 비트가 있어(어두운 동굴·늑대·길 잃음) 필터가 헛짚을 수 있고,
      // 그때 아이는 이유도 모른 채 그림 없는 페이지를 본다. 그래서 **순화본 1회**만 시도한다.
      //
      // ⚠️ 이게 우회가 아닌 이유: 같은 질문을 다시 하는 게 아니라 **다른 질문**을 한다.
      //    순화는 위험 요소를 빼는 방향이라, 진짜 부적절한 프롬프트는 순화해도 통과하지 못하고
      //    오차단된 정상 장면만 되살아난다. 실패하면 거기서 끝이다(총 2회, 종전 최대 24회).
      if (isSafetyBlockedError(primaryError)) {
        console.warn(
          `[generate-images] 안전 차단 — 같은 프롬프트 재시도를 건너뛰고 순화본 1회만 시도한다:`,
          primaryError instanceof Error ? primaryError.message : String(primaryError),
        );
        try {
          imageUrl = await callGeminiImageAPI(PAGE_MODEL_PRIMARY, SAFETY_SOFTEN_NOTE);
          l.log(`순화본으로 복구 성공 (page=${pageNumber ?? type})`);
        } catch (softenError) {
          console.warn(
            `[generate-images] 순화본도 차단·실패 — 이 페이지는 그림 없이 간다:`,
            softenError instanceof Error ? softenError.message : String(softenError),
          );
          // [CS-P0-002] **순화까지 실패했을 때만** 센다. 순화로 회수된 건은 사용자가 정상
          // 그림을 받았으므로 사고가 아니다 — 그것까지 세면 경보가 오차단 노이즈로 덮인다.
          // 여기 도달 = 아이가 끝내 그림 없는 페이지를 봤다는 뜻이다.
          skipFunnel || bumpFunnel("err_safety_blocked");
          // 최초 차단 사유를 던진다 — 순화본의 사유보다 원인 진단에 쓸모 있다.
          throw primaryError;
        }
      } else {
        console.warn(
          `Primary model (${PAGE_MODEL_PRIMARY}) failed, falling back to ${FALLBACK_MODEL}:`,
          primaryError instanceof Error ? primaryError.message : String(primaryError),
        );
        try {
          imageUrl = await callGeminiImageAPI(FALLBACK_MODEL);
          usedTier = "fallback";
        } catch (fallbackError) {
          // ── 3단: 다른 제공사 ──────────────────────────────────────────────
          // 1·2단은 **같은 `GEMINI_API_KEY`**를 쓴다. 이 제품이 실제로 겪은 장애는 모델 하나가
          // 죽는 게 아니라 선불 지갑 고갈 → 프로젝트 전면 429였고(memory `gemini-prepay-wallet-outage`),
          // 그때 2단은 죽은 지갑을 한 번 더 두드릴 뿐이었다. 여기서 **지갑을 바꾼다.**
          //
          // 🔴 안전 차단이면 내려가지 않는다. 2단에 도달했다는 건 1단이 안전 차단이 **아니었다**는
          //    뜻이지만, 2단은 다른 모델이라 자기 판정을 내릴 수 있다. 그걸 또 다른 제공사에 넘기면
          //    «통과할 때까지 심판을 바꾸는» 구조가 된다 — `geminiSafety.isSafetyBlockedError` 주석의
          //    규율(재시도 금지 클래스)은 제공사가 바뀌어도 같다.
          //    ⚠️ [알려진 구멍] 이 경로는 아이가 끝내 그림 없는 페이지를 보는데도
          //       `err_safety_blocked`를 세지 않는다(2026-08-30 이전부터). 지표 정의를 장애 대응
          //       PR에서 바꾸면 계열의 과거 해석이 깨지므로 여기서 손대지 않고 BACKLOG로 분리했다.
          if (isSafetyBlockedError(fallbackError) || !crossProviderAvailable(OPENAI_API_KEY)) {
            console.error(`Both Gemini models failed. Last error:`, fallbackError);
            throw fallbackError;
          }
          console.warn(
            `Gemini 두 모델 모두 실패 — 교차 제공자(${CROSS_PROVIDER_IMAGE_MODEL})로 내려간다:`,
            fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
          );
          try {
            imageUrl = await callCrossProviderImageAPI();
            usedTier = "xprov";
          } catch (crossProviderError) {
            console.error(`3단(교차 제공자)까지 실패. Last error:`, crossProviderError);
            throw crossProviderError;
          }
        }
      }
    }

    console.log(`${type} image generated successfully`);
    // [폴백 비율 2026-08-30] 총계(image_generated)는 그대로 두고 **그중 폴백이 몇 건인지만**
    //   따로 센다 — PRIMARY와 FALLBACK의 단가가 2배 차이라(50원 vs 97원) 이 비율이 없으면
    //   «장당 50원»이 폴백 0% 가정 위에만 선다.
    //     실단가 = (image_generated − img_ok_fallback) × 50원 + img_ok_fallback × 97원
    //   ⚠️ 스테이지 이름은 **역할**이지 모델명이 아니다 — 모델명을 박으면 다음 교체 때 또 샌다
    //   (2026-08-30 하드코딩 12곳으로 실제로 겪었다 · DEV-LESSONS W29).
    //   ⚠️ 이 줄은 아래 image_generated **위**에 둔다. `rateLimit.test.ts`의 배선 가드가
    //   `image_generated`와 `recordSuccess`의 **문자 거리**로 인접성을 재기 때문이다(프록시).
    //   사이에 끼우면 의도는 그대로인데 가드가 깨진다.
    if (usedTier === "fallback") skipFunnel || bumpFunnel("img_ok_fallback");
    // 3단은 **제공사가 갈린 사건**이라 폴백률과 따로 센다 — 여기 카운트가 0이 아니면
    // 그날 Gemini 지갑에 문제가 있었다는 뜻이고, 그건 원가가 아니라 장애 신호다.
    if (usedTier === "xprov") skipFunnel || bumpFunnel("img_ok_xprov");
    // [원가 계측 2026-08-01] 실제로 **생성에 성공한** 이미지만 센다(요청 수 아님 — 실패·폴백은
    //   과금이 다르다). 지금까지 "무료 세션 한 건이 이미지를 몇 장 쓰는가"를 코드 경로로 추정만
    //   해 왔는데, 그 추정이 조연 초상 선생성 시점 같은 비용 결정의 유일한 근거였다.
    //   PII 0 — 단계 이름 하나뿐이라 기존 퍼널 카운터와 같은 계약이다.
    skipFunnel || bumpFunnel("image_generated");
    // [성공 축] 과금이 실제로 일어난 유일한 지점 — 여기서만 storyId 성공 버킷이 오른다.
    //   await 이유: Edge 런타임은 응답 반환 후 대기 중 promise를 보장하지 않는다. 이미지
    //   생성(수십 초) 대비 RPC 1회(수십 ms)는 무시 가능하고, 놓친 카운트는 한도 초과 방향이라
    //   비싸다. recordSuccess는 던지지 않는다(내부 로그 처리).
    await rl.recordSuccess();

    return new Response(
      JSON.stringify({
        imageUrl,
        imageDataUrl: imageUrl,
        type,
        pageNumber: type === 'page' ? pageNumber : undefined
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-images function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate image" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
