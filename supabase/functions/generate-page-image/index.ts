// DEPRECATED: 현재 프론트엔드에서 호출하지 않음 (2026-03)
// 삭제 전 다른 클라이언트 호출 여부 확인 필요

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { buildInlinePagePrompt } from "../_shared/prompts/index.ts";
import type { ImageStoryBible } from "../_shared/types.ts";

/**
 * @deprecated Use `generate-images` with `{ type: "page" }`.
 * Kept for backward compatibility with older clients.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imagePrompt, characterName, storyBible } = await req.json();
    
    console.log(
      "[DEPRECATED] generate-page-image called. Prefer generate-images(type=page).",
      storyBible ? "(with Story Bible)" : ""
    );
    
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    const enhancedPrompt = buildInlinePagePrompt(
      imagePrompt,
      characterName,
      storyBible as ImageStoryBible | undefined
    );

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: enhancedPrompt }],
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
    const imageUrl = `data:${mime};base64,${b64}`;

    console.log("Page image generated successfully");

    return new Response(
      JSON.stringify({
        imageUrl,
        deprecated: true,
        recommendedFunction: "generate-images",
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "X-Function-Deprecated": "true",
          "X-Function-Replacement": "generate-images",
        }
      }
    );
  } catch (error) {
    console.error("Error in generate-page-image function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate image" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
