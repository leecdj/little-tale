import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import type { WriterLevel, StoryTheme, BookLanguage, MainCharacter } from "../_shared/types.ts";
import { 
  buildSummarySystemPrompt, 
  getSummaryToolDefinition,
  buildStoryBible,
  LEVEL_SPECS,
  type SummaryPromptContext 
} from "../_shared/prompts/index.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  chatSummaryTitlesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";

/**
 * Enhanced Chat Summary + FactPack + Outline20 Generator v4.1
 * 
 * 리팩토링된 버전:
 * - 프롬프트 모듈 분리 (_shared/prompts/summary.ts)
 * - 상수 중앙화 (_shared/constants.ts)
 * - 타입 통합 (_shared/types.ts)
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

    const parsedBody = chatSummaryTitlesBodySchema.safeParse(raw);
    if (!parsedBody.success) {
      return responseFromZodError(parsedBody.error);
    }

    const { theme, bookLanguage, character, allAnswers, storyLevel } = parsedBody.data;

    console.log("=== Enhanced Summary Generator v4.1 ===");
    console.log("Theme:", theme, "Language:", bookLanguage, "Level:", storyLevel);
    console.log("Answers count:", allAnswers.length);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const spec = LEVEL_SPECS[storyLevel as WriterLevel] || LEVEL_SPECS.sprout;

    // Build prompt context
    const promptContext: SummaryPromptContext = {
      character: character as MainCharacter,
      level: storyLevel as WriterLevel,
      theme: (theme as StoryTheme) || 'adventure',
      language: (bookLanguage as BookLanguage) || 'ko',
      allAnswers
    };

    // Build Story Bible
    const storyBible = buildStoryBible(
      character as MainCharacter,
      storyLevel as WriterLevel,
      (theme as StoryTheme) || 'adventure'
    );

    // Build system prompt using the module
    const systemPrompt = buildSummarySystemPrompt(promptContext);

    // Get tool definition
    const toolDefinition = getSummaryToolDefinition((bookLanguage as BookLanguage) || 'ko');

    console.log(`Using ${spec.label} (${spec.age}) level specs`);

    const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeoutMs: 45_000,
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `위 Q&A 대화를 분석하여 FactPack, Outline20, 제목 3개를 생성해주세요. mustInclude에는 아이가 실제로 말한 구체적인 내용 5개를 포함하세요.` }
        ],
        tools: [toolDefinition],
        tool_choice: { type: "function", function: { name: "create_enhanced_summary" } },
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
    
    // Add storyBible to result
    const enhancedResult = {
      ...result,
      storyBible,
      // Legacy compatibility: keep summary as alias
      summary: result.summary_ko
    };

    console.log("=== Enhanced Summary Generated ===");
    console.log("Level:", storyLevel);
    console.log("Titles:", result.titleSuggestions);
    console.log("FactPack.mustInclude:", result.factPack?.mustInclude?.length || 0, "items");
    console.log("Outline20:", result.outline20?.length || 0, "pages");
    console.log("Consistency:", JSON.stringify(result.consistencyChecks));

    return successResponse(enhancedResult);
  } catch (error) {
    console.error("Error in chat-summary-titles function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate summary and titles",
      500,
    );
  }
});
