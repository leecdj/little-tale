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
import { isStoryGenV2Enabled, isBeatEnrichEnabled } from "../_shared/featureFlags.ts";
import {
  chatSummaryTitlesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { analyzeStoryAnswers } from "../_shared/pipeline/storyAnalyzer.ts";
import { enrichOutline20, validateOutline20 } from "../_shared/pipeline/outlineComposer.ts";
import { assignPageRoles } from "../_shared/pipeline/storyStructure.ts";
import { validateOutline } from "../_shared/pipeline/postProcessors/outlineValidators.ts";
import { buildOutlineRepairInstruction, applyOutlineRepair } from "../_shared/pipeline/postProcessors/outlineRepair.ts";
import { buildBeatEnricherMessages, buildEnricherRequestBody, mergeEnrichedBeats, checkEnrichSanity } from "../_shared/pipeline/beatEnricher.ts";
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

    // S6 레이어1 — outline 검증 + 좁은 targeted repair (flag ON 전용, fail-open).
    // gate 결함(복선 없음·추상 갈등·교훈 결말)이면 1콜 gpt-4o로 결핍 필드만 고쳐 in-place 병합(좋아졌을 때만).
    // page 타임아웃과 무관(별도 함수), 45s 메인 뒤 조건부 +≤20s. 실패 시 원본 outline 출고.
    if (storyGenV2 && Array.isArray(result.outline20) && result.outline20.length > 0) {
      try {
        const before = validateOutline(result.outline20, result.factPack);
        const beforeGates = before.filter((i) => i.severity === "gate").length;
        const logs = before.filter((i) => i.severity === "log");
        if (logs.length) console.log("[v2-outline] log:", logs.map((i) => i.check));
        if (beforeGates > 0) {
          console.log("[v2-outline] gate issues:", before.filter((i) => i.severity === "gate").map((i) => i.check));
          const repairStart = Date.now();
          const rr = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
            timeoutMs: 20_000,
            maxRetries: 0, // best-effort: 실패/지연 시 원본 outline 출고 (fail-open)
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [
                { role: "system", content: "너는 한국 그림책 이야기 설계 편집자다. 소재·캐릭터는 유지하고 구조 결함만 고친다. JSON만 출력." },
                {
                  role: "user",
                  content:
                    buildOutlineRepairInstruction(before, result.outline20.map((o: { page: number }) => o.page)) +
                    "\n\n[현재 설계]\nstorySpine.conflict: " +
                    String(result.factPack?.storySpine?.conflict ?? result.factPack?.conflictSeed ?? "(없음)") +
                    "\noutline(page:beat): " +
                    result.outline20.map((o: { page: number; beat?: string }) => `${o.page}:${o.beat ?? ""}`).join(" | "),
                },
              ],
              response_format: { type: "json_object" },
              temperature: 0.7,
            }),
          });
          console.log(`[timing] v2-outline repair fetch ${Date.now() - repairStart}ms (status ${rr.status})`);
          if (rr.ok) {
            const rd = await rr.json();
            const patch = JSON.parse(rd.choices?.[0]?.message?.content ?? "{}");
            const merged = applyOutlineRepair(result.outline20, result.factPack, patch, before.map((i) => i.check));
            const afterGates = validateOutline(merged.outline, merged.factPack).filter((i) => i.severity === "gate").length;
            if (afterGates < beforeGates) {
              result.outline20 = merged.outline; // in-place → 프론트 재전송·하류 enrichment 모두 repair본
              result.factPack = merged.factPack;
              console.log(`[v2-outline] repaired: gate ${beforeGates} → ${afterGates} (교체)`);
            } else {
              console.log(`[v2-outline] repair 미개선(${beforeGates}→${afterGates}) — 원본 유지`);
            }
          } else {
            console.warn(`[v2-outline] repair 콜 실패(${rr.status}) — 원본 유지`);
          }
        }
      } catch (e) {
        console.warn("[v2-outline] repair 오류 — 원본 유지:", e instanceof Error ? e.message : String(e));
      }
    }

    // Sprint 2.2 — outline20 enrichment + validation (storyAnalysis 있을 때만)
    const rawOutline20 = Array.isArray(result.outline20) ? result.outline20 : [];
    const enrichedPages = storyAnalysis && rawOutline20.length > 0
      ? enrichOutline20(rawOutline20, storyAnalysis)
      : null;
    const outlineValidation = storyAnalysis && rawOutline20.length > 0
      ? validateOutline20(rawOutline20, storyAnalysis)
      : null;

    // STORY_GEN_V2 후속 — beat 장면화 enricher (flag BEAT_ENRICH_ENABLED 전용, fail-open).
    // 진단(docs/superpowers/plans/2026-07-03-book-gen-craft-experiment-results.md): 병목=Planner의 beat 산문-craft.
    // gpt-5.5(reasoning_effort=low)로 요약 beat → "장면 지시서". 옵션 B: 모든 outline 처리 뒤 마지막에 beat만 in-place 재작성.
    // 실패/미달 시 원본 유지(v2-repair 패턴). 프론트 타임아웃 상향(75s)과 정합. writer(gpt-4o)·타 함수 무변경.
    // ⚠️ sprout 전용: 실험 검증(craft-experiment-results.md)이 sprout(4-6세) 단일 시나리오만 커버하고,
    //    enricher 프롬프트도 "4-6세 아이 말투" 규칙이라 Strong(6-8세)에 적용하면 대사가 퇴행할 수 있다.
    //    절대룰 #5(한쪽만 적용 방지) 준수 — Strong은 별도 레벨별 프롬프트 분기 + judge 검증 후 확장.
    if (isBeatEnrichEnabled() && storyLevel === "sprout" && Array.isArray(result.outline20) && result.outline20.length === 20) {
      try {
        const { system, user } = buildBeatEnricherMessages(result.outline20, result.factPack ?? {});
        const enrichStart = Date.now();
        const er = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
          timeoutMs: 30_000, // gpt-5.5-low 실측 ~27s + 3s 여유. 초과 시 fail-open(원본 유지). 메인45+enrich30=75s=프론트 천장.
          maxRetries: 0,     // best-effort: 실패/지연 시 원본 outline 출고 (fail-open)
          body: JSON.stringify(buildEnricherRequestBody([
            { role: "system", content: system },
            { role: "user", content: user },
          ])),
        });
        console.log(`[timing] beat-enrich fetch ${Date.now() - enrichStart}ms (status ${er.status})`);
        if (er.ok) {
          const ed = await er.json();
          const parsed = JSON.parse(ed.choices?.[0]?.message?.content ?? "{}");
          const pages = Array.isArray(parsed.pages) ? parsed.pages : (Array.isArray(parsed) ? parsed : []);
          const merged = mergeEnrichedBeats(result.outline20, pages);
          const sanity = checkEnrichSanity(merged, result.factPack?.mustInclude ?? []);
          if (sanity.ok) {
            result.outline20 = merged; // in-place → 프론트 재전송·하류 writer 모두 장면 beat
            // 주의: enrichedPages/outlineValidation(라인 233-238, 아래 로그)은 pre-enrich beats 기준.
            //   둘 다 프론트 소비 0건(orphan)이라 기능 영향 없으나, 로그로 커버리지 진단 시 이 점 유의.
            console.log(`[beat-enrich] applied (${pages.length} pages, ${Date.now() - enrichStart}ms)`);
          } else {
            console.warn(`[beat-enrich] sanity 실패(${sanity.reason}) — 원본 유지`);
          }
        } else {
          console.warn(`[beat-enrich] 콜 실패(${er.status}) — 원본 유지`);
        }
      } catch (e) {
        console.warn("[beat-enrich] 오류 — 원본 유지:", e instanceof Error ? e.message : String(e));
      }
    }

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
