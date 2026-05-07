import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { 
  buildCoverImagePrompt,
  buildPageImagePrompt 
} from "../_shared/prompts/index.ts";
import type { MainCharacter, ImageStoryBible } from "../_shared/types.ts";
import { normalizeStoryTheme } from "../_shared/worldBuilding.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { resolveReferenceImageInlinePart } from "../_shared/referenceImageForGemini.ts";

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
    } = body;

    const imageStoryBible = visualAnchorBible ?? storyBible;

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
        { attachedReferencePortrait: attachedPortrait },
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
        { attachedReferencePortrait: attachedPortrait, theme: storyTheme },
      );
    } else {
      throw new Error("Invalid type. Must be 'cover' or 'page'");
    }

    console.log("Image prompt length:", prompt.length, "inlineRef:", attachedPortrait);

    const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (inlineRef) {
      userParts.push(inlineRef);
    }
    userParts.push({ text: prompt });

    const response = await fetchWithRetry(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY,
        },
        timeoutMs: 60_000,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: userParts,
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini Images API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI 사용 크레딧이 부족합니다." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`Gemini Images API error: ${response.status}`);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const inline =
      Array.isArray(parts)
        ? parts.find((p: any) => p?.inlineData?.data || p?.inline_data?.data)
        : undefined;
    const b64: string | undefined = inline?.inlineData?.data || inline?.inline_data?.data;
    const mime: string =
      inline?.inlineData?.mimeType ||
      inline?.inline_data?.mime_type ||
      "image/png";
    if (!b64 || typeof b64 !== "string") {
      console.error("No inline image in Gemini response:", JSON.stringify(data).substring(0, 1200));
      throw new Error("No image generated");
    }
    const imageDataUrl = `data:${mime};base64,${b64}`;

    console.log(`${type} image generated successfully`);

    return new Response(
      JSON.stringify({ 
        imageUrl: imageDataUrl,
        imageDataUrl,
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
