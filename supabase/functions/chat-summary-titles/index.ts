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
import { guardPaidCall, BOOK_LLM_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import { analyzeStoryAnswers } from "../_shared/pipeline/storyAnalyzer.ts";
import { isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { quickBookAnswers } from "../_shared/quickBookAnswers.ts";
import { buildAuthoredBookOutputs } from "../_shared/prompts/companionBook.ts";
import { stripPaidStoryText } from "../_shared/paywallText.ts";
import { assignPageRoles } from "../_shared/pipeline/storyStructure.ts";
import { validateOutline } from "../_shared/pipeline/postProcessors/outlineValidators.ts";
import { buildOutlineRepairInstruction, applyOutlineRepair } from "../_shared/pipeline/postProcessors/outlineRepair.ts";
import type { StoryAnalysis } from "../_shared/pipelineTypes.ts";
import { resolveStoryLevel } from "../_shared/storyLevelPolicy.ts";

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

    // ── 비용 가드 [P0-1] — 검증 통과 직후, 유료 LLM 호출 **전**.
    //    요약·제목 — 권당 1회지만 gpt-4o라 책 계열 예산.
    //    verify_jwt=false라 무인증 도달이 가능하고 건당 실과금이다(프로덕션 실측 확인).
    //    잘못된 요청은 위 zod에서 이미 걸러졌으므로 예산을 소모하지 않는다.
    const rlBlocked = await guardPaidCall(req, "llm-book", BOOK_LLM_LIMITS_DEFAULT, "BOOK_RL");
    if (rlBlocked) return rlBlocked;

    const { theme, bookLanguage, character, storyLevel: rawStoryLevel, variationSeed, childName, quick } = parsedBody.data;
    /* [2026-10-09 부모 1분 모드(A)] `quick`이면 답을 서버가 만든다 — 챗과 같은 저작 템플릿으로 «질문마다 기본 카드»
       (`quickBookAnswers`). 응답에 그 답을 실어 클라가 저장한다(결제 뒤 재유도의 입력). */
    const allAnswers: typeof parsedBody.data.allAnswers = quick
      ? (quickBookAnswers({
          theme: (theme as string) || "adventure",
          seed: variationSeed ?? 0,
          childName,
          heroName: (character as MainCharacter | null)?.name,
        }) as typeof parsedBody.data.allAnswers)
      : parsedBody.data.allAnswers;
    // [보안 P1-8] 연령 레벨은 서버가 확정한다 — 클라 값을 그대로 쓰면 "strong" 한 줄로
    // LLM 0콜 경로가 최대비용 경로로 바뀐다. 근거는 storyLevelPolicy.ts.
    const storyLevel = resolveStoryLevel(rawStoryLevel);
    console.log("childName present:", !!childName);

    console.log("=== Enhanced Summary Generator v4.1 ===");
    console.log("Theme:", theme, "Language:", bookLanguage, "Level:", storyLevel);
    console.log("Answers count:", allAnswers.length);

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

    // [북 연동 spec 2026-07-08] companion(sprout) 완주 = 결정론 조립, LLM 0콜 (~0.5s — 요약 팝업 즉시).
    // 레거시 no-optionId 세션도 내부 휴리스틱 파생으로 같은 경로 (LLM 폴백 없음). Strong/OFF는 아래 기존 경로.
    const companionNative = isCompanionChatEnabled() && storyLevel === "sprout";
    /* [2026-10-09] quick은 결정론 저작 경로에서만 뜻이 있다 — 아니면 유료 LLM 경로로 빠져 과금 뒤 답 없이 끝난다(검수 지적). */
    if (quick && !companionNative) return errorResponse("quick book unavailable", 400);
    if (companionNative) {
      const book = buildAuthoredBookOutputs({
        theme: (theme as string) || "adventure",
        variationSeed: variationSeed ?? 0,
        allAnswers,
        childName,
        heroName: (character as MainCharacter | null)?.name,
        // [번역 2026-08-22] 아이가 고른 책 언어. 이걸 안 넘기면 저작기에 파라미터를 만들어 놓고도
        //   **아무도 안 쓴다** — 실제로 배포 후 라이브에서 영어를 골라도 한국어 책이 나왔다.
        language: (bookLanguage as string) || "ko",
      });
      // [보안 7단계 P1-13] 제목·요약에 아이가 만든 캐릭터 이름이 들어갈 수 있어 **개수만** 남긴다.
      // (2026-08-05 정정: 제목에서는 이름 토큰이 빠졌지만 요약엔 그대로라 로깅 정책은 유지.)
      console.log("[book-authored] deterministic outputs:", JSON.stringify({
        titleCount: book.titleSuggestions?.length ?? 0,
      }));
      // enrichedPages/outlineValidation은 응답에서 제거됨(2026-07-30 감사 F1) — 소비부 0건이었고,
      // 저작본(결정론) 경로에선 검증 자체가 무의미. 복원하려면 소비부부터 만들 것.
      //
      // [ADR-0019 텍스트 페이월 C안] 유료 범위(p5~) 본문은 응답에 싣지 않는다 — 저작 경로는
      // 순수 함수라 결제 시점에 generate-story-pages가 같은 입력으로 **재유도**한다(0 LLM 콜).
      // 그래서 여기엔 auth·storyId가 필요 없고("storyId 빼고 호출" 우회로 자체가 없다),
      // beat·sceneSpec은 본문이 아니므로 유지(무료 fg 조립·이미지 지시가 소비).
      // (클라에 별도 신호는 주지 않는다 — bg 단계는 코호트 무관 no-op라 소비부가 없다. 스펙 §4 3-F.)
      const { outline: strippedOutline } = stripPaidStoryText(book.outline20);
      return successResponse({
        summary_ko: book.summary_ko,
        factPack: book.factPack,
        outline20: strippedOutline,
        titleSuggestions: book.titleSuggestions,
        consistencyChecks: book.consistencyChecks,
        storyBible,
        storyAnalysis: book.storyAnalysis,
        summary: book.summary_ko, // legacy alias — 기존 응답 계약 유지
        ...(quick ? { allAnswers } : {}),
      });
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Sprint 2.1 — 사용자 답변 분석 (degraded mode on failure: tool call still runs)
    let storyAnalysis: StoryAnalysis | null = null;
    try {
      storyAnalysis = await analyzeStoryAnswers({
        allAnswers,
        level: storyLevel as WriterLevel,
        theme: (theme as StoryTheme) || 'adventure',
        characterName: (character as MainCharacter).name,
        openaiApiKey: OPENAI_API_KEY,
        childName,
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
      // 🔴 `allowUnanchored` — **여기만** 켠다. outline 길이는 LLM이 정하므로 우리 계약이 아니고,
      //    앵커표에 없는 길이(예: 14장)가 오면 throw = 생성 전면 실패가 된다. 여기서는 폴백이 옳다
      //    (기존 동작 그대로). 저작·프롬프트처럼 장수가 우리 계약인 자리에서 켜면 봉인이 무의미해진다.
      const roles = assignPageRoles(result.outline20.length, { allowUnanchored: true });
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

    // beat 장면화 enricher는 여기서 실행하지 않는다 — 미리보기 async 2+18 split(2026-07-03)에서
    // generate-story-pages로 이관됨(렌더 직전 per-range enrich). 근거: 인라인(동기) enrich가 58-67s +
    // fail-open 실패라 async로 옮김. chat-summary는 titles+outline20(요약 beat)+factPack+storyBible만
    // 빠르게 반환한다. spec: docs/superpowers/specs/2026-07-03-preview-async-2page-flow.md §5.1.

    // [토큰 누수 안전망 2026-08-05] LLM이 만든 제목·요약에서 중괄호 문자를 벗긴다.
    //   왜: 이 앱에서 `{...}`는 살아 있는 치환 문법이다. 프롬프트로 "중괄호 쓰지 말 것"을
    //   지시했지만 **지시는 게이트가 아니다** — 이 분기엔 titleSuggestions 검사가 하나도 없고,
    //   제목은 표지·책장·공유링크에 남는 영구 자산이라 한 번 새면 계속 보인다.
    //   전례: 2026-07-18 결정론 경로에서 미지원 토큰 `{주인공:이를}`이 완주 팝업에 그대로
    //   노출됐다(companionPalette.test.ts "토큰 누수 가드"). 그쪽은 전수 테스트를 얻었지만
    //   자유 생성인 이 경로는 방어가 프롬프트뿐이었다.
    //   왜 중괄호 "문자만" 지우나: `{인물}의 반짝돌`을 통째로 지우면 "의 반짝돌"이라는 비문이
    //   되지만, 괄호만 벗기면 "인물의 반짝돌"로 문법이 산다. 정확도가 아니라 안 깨지는 게 목적.
    //   ⚠️ companionNative(결정론) 분기는 여기 오지 않는다 — 그쪽 토큰은 이미 sub()로 치환됐다.
    const stripBraces = (s: string) => s.replace(/[{}]/g, "");
    const safeTitles = Array.isArray(result.titleSuggestions)
      ? result.titleSuggestions.map((t) => (typeof t === "string" ? stripBraces(t) : t))
      : result.titleSuggestions;
    const safeSummary = typeof result.summary_ko === "string" ? stripBraces(result.summary_ko) : result.summary_ko;

    // Add storyBible + analysis to result
    // [ADR-0019] 레거시 LLM outline엔 storyText가 없어 strip은 no-op이지만, 미래에 이 분기가
    // 본문을 싣게 되어도 유료 범위가 새지 않도록 같은 초크포인트를 통과시킨다(방어 심층).
    const enhancedResult = {
      ...result,
      titleSuggestions: safeTitles,
      summary_ko: safeSummary,
      outline20: stripPaidStoryText(result.outline20 as Array<Record<string, unknown>> | undefined).outline,
      storyBible,
      storyAnalysis,
      // Legacy compatibility: keep summary as alias
      summary: safeSummary
    };

    console.log("=== Enhanced Summary Generated ===");
    console.log("Level:", storyLevel);
    console.log("Titles:", result.titleSuggestions?.length || 0, "suggestions"); // [P1-13] 이름 포함 — 개수만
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
