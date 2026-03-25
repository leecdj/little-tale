import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { 
  buildCoverImagePrompt,
  buildPageImagePrompt 
} from "../_shared/prompts/index.ts";
import type { MainCharacter, StoryTheme, ImageStoryBible } from "../_shared/types.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      type, // 'cover' or 'page'
      character,
      theme,
      finalTitle,
      coverSceneDescription,
      pageNumber,
      pageSceneDescription,
      referenceImageUrl,
      storyBible  // Story Bible for consistency
    } = await req.json();
    
    console.log(`Generating ${type} image`, type === 'page' ? `for page ${pageNumber}` : '', storyBible ? '(with Story Bible)' : '');
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build the prompt based on type, incorporating Story Bible
    let prompt: string;
    if (type === 'cover') {
      if (!coverSceneDescription || !finalTitle) {
        throw new Error("Cover requires: coverSceneDescription and finalTitle");
      }
      prompt = buildCoverImagePrompt(
        character as MainCharacter,
        (theme || 'adventure') as StoryTheme,
        finalTitle,
        coverSceneDescription,
        storyBible as ImageStoryBible | undefined
      );
    } else if (type === 'page') {
      if (!pageNumber || !pageSceneDescription) {
        throw new Error("Page requires: pageNumber and pageSceneDescription");
      }
      prompt = buildPageImagePrompt(
        character as MainCharacter,
        pageNumber,
        pageSceneDescription,
        referenceImageUrl || storyBible?.visualAnchor?.selectedImageUrl,
        storyBible as ImageStoryBible | undefined
      );
    } else {
      throw new Error("Invalid type. Must be 'cover' or 'page'");
    }

    console.log("Image prompt length:", prompt.length);

    // Generate image using Lovable AI Gateway (Gemini)
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [
          {
            role: "user",
            content: prompt
          }
        ],
        modalities: ["image", "text"]
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI Gateway error:", response.status, errorText);
      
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
      
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    
    if (!imageUrl) {
      throw new Error("No image generated");
    }

    console.log(`${type} image generated successfully`);

    return new Response(
      JSON.stringify({ 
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
