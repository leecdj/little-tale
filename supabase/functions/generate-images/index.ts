import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/constants.ts";
import { requiresPaidGate } from "../_shared/paymentGate.ts";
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
import { cropToFullBleed } from "../_shared/imageFullBleedCrop.ts";
import {
  getImageModelUrl,
  PAGE_MODEL_PRIMARY,
  FALLBACK_MODEL,
} from "../_shared/imageModels.ts";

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

// [SceneSpec] wire-boundary guard — validates untrusted browser JSON before it reaches the image prompt.
// Canonical shape: supabase/functions/_shared/prompts/companionSceneSpec.ts (SceneSpec / SceneCastMember /
// SceneCastRef / SceneCrowd). All-or-nothing: any violation → false, so safeSceneSpec below falls back to
// the pre-existing prose "SCENE FOR THIS PAGE" path — exactly what a request without a sceneSpec gets today.
// Never repair/filter individual cast members: a partially-fixed cast disagrees with what the book actually
// contains, which is worse than falling back to prose.
const SCENE_CAST_REFS = new Set(["hero", "helper", "helpee"]);
const SCENE_CROWDS = new Set(["none", "distant-few"]);

function isValidSceneCastMember(member: unknown): boolean {
  if (!member || typeof member !== "object") return false;
  const m = member as { ref?: unknown; name?: unknown; expression?: unknown; action?: unknown };
  return (
    typeof m.ref === "string" && SCENE_CAST_REFS.has(m.ref) &&
    typeof m.name === "string" && m.name.length > 0 &&
    typeof m.expression === "string" &&
    (m.action === undefined || typeof m.action === "string")
  );
}

function isValidSceneSpec(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const s = input as {
    version?: unknown;
    cast?: unknown;
    action?: unknown;
    place?: unknown;
    crowd?: unknown;
    emotion?: unknown;
  };
  return (
    s.version === 1 &&
    Array.isArray(s.cast) && s.cast.length > 0 && s.cast.every(isValidSceneCastMember) &&
    typeof s.action === "string" &&
    (s.place === undefined || typeof s.place === "string") &&
    typeof s.crowd === "string" && SCENE_CROWDS.has(s.crowd) &&
    typeof s.emotion === "string"
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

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

    // ── 서버측 결제 게이트 (P1, fail-closed) ──
    // 유료 페이지(pageNumber > FREE_PREVIEW_PAGES) 이미지는 storyId 필수 +
    // stories.payment_status='paid' 확인. cover·무료 2p·초상 경로는 무검증(무료 퍼널 — 절대룰 #6).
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
        console.error("[generate-images] paid gate: service role env missing — fail closed");
        return paidError("payment gate unavailable");
      }
      const admin = createClient(supabaseUrl, serviceKey);
      const { data: story, error: gateErr } = await admin
        .from("stories")
        .select("payment_status")
        .eq("id", storyId)
        .maybeSingle();
      if (gateErr) {
        console.error("[generate-images] paid gate query failed — fail closed", gateErr);
        return paidError("payment check failed");
      }
      if (!story || story.payment_status !== "paid") {
        console.warn(`[generate-images] paid gate blocked page ${pageNumber} (story ${storyId} not paid)`);
        return paidError("payment required");
      }
    }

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
    // [SceneSpec] 형태 검증 — isValidSceneSpec 실패 시 undefined(=현행 산문 SCENE FOR THIS PAGE 폴백).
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

    const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (inlineRef) {
      userParts.push(inlineRef);
    }
    if (helperInlineRef) {
      userParts.push(helperInlineRef);
    }
    if (helpeeInlineRef) {
      userParts.push(helpeeInlineRef); // 순서 고정: [주인공, helper?, helpee?, text]
    }
    userParts.push({ text: prompt });

    const callGeminiImageAPI = async (
      model: typeof PAGE_MODEL_PRIMARY | typeof FALLBACK_MODEL,
    ): Promise<string> => {
      console.log(`Generating image with model: ${model} (page=${pageNumber ?? type})`);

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
        console.error(`No inline image in response (${model}):`, JSON.stringify(data).substring(0, 500));
        throw new Error("No image generated");
      }

      // full-bleed 보장: Gemini가 프롬프트를 무시하고 그린 테두리/매트/둥근모서리를 결정론 크롭으로 제거
      const fullBleedB64 = await cropToFullBleed(b64);
      console.log(`Image generated successfully with ${model}`);
      return `data:image/png;base64,${fullBleedB64}`;
    };

    let imageUrl: string;
    try {
      imageUrl = await callGeminiImageAPI(PAGE_MODEL_PRIMARY);
    } catch (primaryError) {
      console.warn(
        `Primary model (${PAGE_MODEL_PRIMARY}) failed, falling back to ${FALLBACK_MODEL}:`,
        primaryError instanceof Error ? primaryError.message : String(primaryError),
      );
      try {
        imageUrl = await callGeminiImageAPI(FALLBACK_MODEL);
      } catch (fallbackError) {
        console.error(`Both models failed. Last error:`, fallbackError);
        throw fallbackError;
      }
    }

    console.log(`${type} image generated successfully`);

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
