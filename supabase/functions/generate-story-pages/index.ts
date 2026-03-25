import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, STYLE_KIT } from "../_shared/constants.ts";
import type { 
  WriterLevel, 
  StoryTheme, 
  BookLanguage, 
  MainCharacter,
  PageOutline,
  FactPack 
} from "../_shared/types.ts";
import { 
  buildStorybookSystemPrompt,
  getStorybookToolDefinition,
  LEVEL_SPECS,
  type StorybookPromptContext 
} from "../_shared/prompts/index.ts";

/**
 * Generate Story Pages v4.1
 * 
 * 리팩토링된 버전:
 * - 프롬프트 모듈 분리 (_shared/prompts/storybook.ts)
 * - 상수 중앙화 (_shared/constants.ts)
 * - 타입 통합 (_shared/types.ts)
 * - generate-storybook 함수 기능 통합
 */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      theme,
      bookLanguage,
      character,
      finalTitle,
      allAnswers,
      storyLevel = 'sprout',
      // v4.0 inputs from chat-summary-titles
      outline20,
      factPack,
      storyBible,
      // Legacy support for generate-storybook
      answers,
      language
    } = await req.json();
    
    // Legacy compatibility: support old 'answers' param
    const effectiveAnswers = allAnswers || answers || [];
    const effectiveLanguage = bookLanguage || language || 'ko';
    
    console.log("=== Generate Story Pages v4.1 ===");
    console.log("Theme:", theme, "Language:", effectiveLanguage, "Title:", finalTitle, "Level:", storyLevel);
    console.log("Has Outline20:", !!outline20, "Has FactPack:", !!factPack);
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const spec = LEVEL_SPECS[storyLevel as WriterLevel] || LEVEL_SPECS.sprout;
    
    console.log(`Using ${spec.label} (${spec.age}) level specs`);

    // Build prompt context
    const promptContext: StorybookPromptContext = {
      character: character as MainCharacter,
      level: storyLevel as WriterLevel,
      theme: (theme as StoryTheme) || 'adventure',
      language: effectiveLanguage as BookLanguage,
      finalTitle: finalTitle || '나의 이야기',
      outline20: outline20 as PageOutline[] | undefined,
      factPack: factPack as FactPack | undefined,
      storyBible
    };

    // Build system prompt using the module
    const systemPrompt = buildStorybookSystemPrompt(promptContext);

    // Get tool definition
    const toolDefinition = getStorybookToolDefinition(effectiveLanguage as BookLanguage);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `위 Outline20과 mustInclude를 정확히 따라 20페이지 동화책을 생성하세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요.` }
        ],
        tools: [toolDefinition],
        tool_choice: { type: "function", function: { name: "create_storybook" } },
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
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
    const toolCall = data.choices[0].message.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error("No tool call in response");
    }

    const result = JSON.parse(toolCall.function.arguments);
    
    // Validate mustInclude coverage
    if (factPack?.mustInclude) {
      const allText = result.pages.map((p: { storyText: string }) => p.storyText).join(' ');
      const covered = (factPack as FactPack).mustInclude.filter((item: string) => 
        allText.includes(item) || allText.toLowerCase().includes(item.toLowerCase())
      );
      console.log(`MustInclude coverage: ${covered.length}/${(factPack as FactPack).mustInclude.length}`);
    }

    console.log("=== Story Generated Successfully ===");
    console.log("Pages:", result.pages?.length);
    console.log("First page preview:", result.pages?.[0]?.storyText?.substring(0, 50));

    // Legacy compatibility: wrap in storybook object if needed
    const responseData = result.coverMetadata ? result : { storybook: result };

    return new Response(
      JSON.stringify(responseData),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-story-pages function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate story pages" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
