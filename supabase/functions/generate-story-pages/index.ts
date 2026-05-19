import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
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
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  generateStoryPagesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { validatePages } from "../_shared/pipeline/pageWriter.ts";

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

    const parsedBody = generateStoryPagesBodySchema.safeParse(raw);
    if (!parsedBody.success) {
      return responseFromZodError(parsedBody.error);
    }

    const {
      theme,
      bookLanguage,
      character,
      finalTitle,
      allAnswers,
      storyLevel,
      outline20,
      factPack,
      storyBible,
      answers,
      language,
    } = parsedBody.data;

    // Legacy compatibility: support old 'answers' param (빈 배열도 allAnswers 우선)
    const effectiveAnswers = allAnswers != null ? allAnswers : (answers ?? []);
    const effectiveLanguage = bookLanguage || language || 'ko';
    
    console.log("=== Generate Story Pages v4.1 ===");
    console.log("Theme:", theme, "Language:", effectiveLanguage, "Title:", finalTitle, "Level:", storyLevel);
    console.log("Has Outline20:", !!outline20, "Has FactPack:", !!factPack);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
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

    const response = await fetchWithRetry(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
        },
        timeoutMs: 60_000,
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: systemPrompt,
            },
            {
              role: "user",
              content: "위 Outline20과 mustInclude의 방향·소재를 따라 20페이지 동화책을 생성하세요. storyText는 sprout/strong 규칙으로 재창작하고, 아이 답변 문장을 그대로 복사하지 마세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요.",
            },
          ],
          tools: [toolDefinition],
          tool_choice: { type: "function", function: { name: "create_storybook" } },
          temperature: 0.7,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      
      if (response.status === 429) {
        return errorResponse("요청이 너무 많습니다. 잠시 후 다시 시도해주세요.", 429);
      }
      if (response.status === 402) {
        return errorResponse("AI 사용 크레딧이 부족합니다.", 402);
      }
      
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      console.error("No tool call in response:", JSON.stringify(data).substring(0, 500));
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

    // Sprint 2.3 — 본편 글 품질 검증 (5 post-processors)
    let validationReport: ReturnType<typeof validatePages> | null = null;
    if (Array.isArray(result.pages) && result.pages.length > 0) {
      validationReport = validatePages(
        result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
          pageNumber: typeof p.pageNumber === 'number' ? p.pageNumber : idx + 1,
          storyText: p.storyText ?? '',
        })),
        storyLevel as WriterLevel,
      );
      console.log('Pages validation:', JSON.stringify({
        passedPages: validationReport.passedPages,
        totalPages: validationReport.totalPages,
        averageScore: validationReport.averageScore.toFixed(1),
        globalIssues: validationReport.globalIssues,
      }));
    }

    // Legacy compatibility: wrap in storybook object if needed
    const responseData = result.coverMetadata
      ? { ...result, validationReport }
      : { storybook: result, validationReport };

    return successResponse(responseData);
  } catch (error) {
    console.error("Error in generate-story-pages function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate story pages",
      500,
    );
  }
});
