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
import { isStoryGenV2Enabled } from "../_shared/featureFlags.ts";
import {
  chatSummaryTitlesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { analyzeStoryAnswers } from "../_shared/pipeline/storyAnalyzer.ts";
import { enrichOutline20, validateOutline20 } from "../_shared/pipeline/outlineComposer.ts";
import { assignPageRoles } from "../_shared/pipeline/storyStructure.ts";
import type { StoryAnalysis } from "../_shared/pipelineTypes.ts";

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
    // STORY_GEN_V2 flag (OFF=현 파이프라인 byte-동일)
    const storyGenV2 = isStoryGenV2Enabled();

    const promptContext: SummaryPromptContext = {
      character: character as MainCharacter,
      level: storyLevel as WriterLevel,
      theme: (theme as StoryTheme) || 'adventure',
      language: (bookLanguage as BookLanguage) || 'ko',
      allAnswers,
      storyGenV2,
    };

    // Build Story Bible
    const storyBible = buildStoryBible(
      character as MainCharacter,
      storyLevel as WriterLevel,
      (theme as StoryTheme) || 'adventure'
    );

    // Sprint 2.1 — 사용자 답변 분석 (degraded mode on failure: tool call still runs)
    let storyAnalysis: StoryAnalysis | null = null;
    try {
      storyAnalysis = await analyzeStoryAnswers({
        allAnswers,
        level: storyLevel as WriterLevel,
        theme: (theme as StoryTheme) || 'adventure',
        characterName: (character as MainCharacter).name,
        openaiApiKey: OPENAI_API_KEY,
      });
      console.log('storyAnalysis:', JSON.stringify({
        locationCount: storyAnalysis.locations.length,
        sideCharCount: storyAnalysis.sideCharacters.length,
        mustIncludeCount: storyAnalysis.mustInclude.length,
        dream: storyAnalysis.dream,
        primaryArousal: storyAnalysis.primaryArousal,
      }));
    } catch (analysisError) {
      console.warn(
        'storyAnalysis failed (continuing without enrichment):',
        analysisError instanceof Error ? analysisError.message : String(analysisError),
      );
    }

    // Build system prompt using the module
    const systemPrompt = buildSummarySystemPrompt(promptContext);

    // Get tool definition (v2면 storySpine·pageRole 등 스키마 확장)
    const toolDefinition = getSummaryToolDefinition((bookLanguage as BookLanguage) || 'ko', storyGenV2);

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

    // STORY_GEN_V2 — pageRole을 결정론적으로 덮어씀 (LLM 값 무시 → climax 정확히 p15).
    // flag OFF면 스킵 = 현 파이프라인 동일.
    if (storyGenV2 && Array.isArray(result.outline20) && result.outline20.length > 0) {
      const roles = assignPageRoles(result.outline20.length);
      result.outline20.forEach((o: { pageRole?: string }, i: number) => { o.pageRole = roles[i]; });
    }

    // STORY_GEN_V2 — childElements를 storyAnalysis에서 결정론적으로 취합 (B4).
    // LLM이 factPack.childElements를 비워도 활용률/과반복 검증(B5)이 작동하도록 보장.
    if (storyGenV2 && result.factPack) {
      const derived = new Set<string>();
      const add = (arr?: string[]) => (arr ?? []).forEach((e) => { const t = String(e ?? "").trim(); if (t.length >= 2) derived.add(t); });
      add(result.factPack.childElements);
      add(result.factPack.mustInclude);
      if (storyAnalysis) {
        add(storyAnalysis.locations); add(storyAnalysis.objects);
        add(storyAnalysis.actions); add(storyAnalysis.sideCharacters);
      }
      result.factPack.childElements = [...derived];
      console.log(`[v2] childElements 취합: ${result.factPack.childElements.length}개`);
    }

    // Sprint 2.2 — outline20 enrichment + validation (storyAnalysis 있을 때만)
    const rawOutline20 = Array.isArray(result.outline20) ? result.outline20 : [];
    const enrichedPages = storyAnalysis && rawOutline20.length > 0
      ? enrichOutline20(rawOutline20, storyAnalysis)
      : null;
    const outlineValidation = storyAnalysis && rawOutline20.length > 0
      ? validateOutline20(rawOutline20, storyAnalysis)
      : null;

    // Add storyBible + analysis to result
    const enhancedResult = {
      ...result,
      storyBible,
      storyAnalysis,
      enrichedPages,
      outlineValidation,
      // Legacy compatibility: keep summary as alias
      summary: result.summary_ko
    };

    console.log("=== Enhanced Summary Generated ===");
    console.log("Level:", storyLevel);
    console.log("Titles:", result.titleSuggestions);
    console.log("FactPack.mustInclude:", result.factPack?.mustInclude?.length || 0, "items");
    console.log("Outline20:", result.outline20?.length || 0, "pages");
    console.log("Consistency:", JSON.stringify(result.consistencyChecks));
    if (outlineValidation) {
      console.log("outlineValidation:", JSON.stringify({
        isValid: outlineValidation.isValid,
        errors: outlineValidation.errors.length,
        warnings: outlineValidation.warnings.length,
        mustIncludeCoverage: outlineValidation.mustIncludeCoverage.toFixed(2),
      }));
    }

    return successResponse(enhancedResult);
  } catch (error) {
    console.error("Error in chat-summary-titles function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate summary and titles",
      500,
    );
  }
});
