import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { 
  buildAnimationMusicSystemPrompt,
  getAnimationMusicToolDefinition,
  type AnimationStoryPage
} from "../_shared/prompts/index.ts";
import type { MainCharacter, StoryTheme } from "../_shared/types.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      theme,
      character,
      finalTitle,
      pages
    } = await req.json();
    
    console.log("Generating animation and music metadata for:", finalTitle);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Build system prompt
    const systemPrompt = buildAnimationMusicSystemPrompt(
      theme as StoryTheme,
      character as MainCharacter,
      finalTitle,
      pages as AnimationStoryPage[]
    );

    // Call OpenAI API with function calling for structured output
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "위 스토리북을 위한 애니메이션과 배경음악 메타데이터를 생성해주세요." }
        ],
        tools: [getAnimationMusicToolDefinition()],
        tool_choice: { type: "function", function: { name: "create_animation_music_metadata" } },
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices[0].message.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error("No tool call in response");
    }

    const result = JSON.parse(toolCall.function.arguments);
    
    console.log("Animation and music metadata generated successfully");
    console.log("Total animation duration:", result.animationMetadata.totalDuration, "seconds");
    console.log("Music sections:", result.musicMetadata.sections.length);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-animation-music function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate metadata" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
