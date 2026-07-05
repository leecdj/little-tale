import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { getChatPhase, DEFAULT_GUIDED_QUESTION_COUNT } from "../_shared/types.ts";
import {
  buildQuestionSystemPrompt,
  buildStaticQuestionSystemBase,
  buildQuestionUserSupplements,
  buildCreativeQuestionGuide,
  buildCompanionSystemBase,
  buildCompanionTurnGuide,
  renderCompanionRecent,
  verbatimValueOptionsForBeat,
  type QuestionPromptContext,
} from "../_shared/prompts/index.ts";
import {
  buildRetryInstruction,
  extractKeywordsFromAnswer,
  validateGeneratedStoryQuestion,
  validateCompanionOutput,
} from "../_shared/storyQuestionValidation.ts";
import {
  mapCompanionResponse,
  type CompanionChoice,
} from "../_shared/companionResponse.ts";
import { detectAnswerEndingType } from "../_shared/answerAnalysis.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  buildDeterministicStoryMemory,
  renderStoryMemoryForPrompt,
} from "../_shared/storyMemory.ts";
import { isDialogueEnrichmentEnabled, isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { buildCompanionGuide, phaseLocalIndex } from "../_shared/companionChat.ts";
import { deriveGameState } from "../_shared/prompts/companionGameState.ts";
import { beatFor } from "../_shared/prompts/companionBeats.ts";
import {
  renderRecentAnswersForPrompt,
  buildRecallCausalityGuide,
  buildNarrativeQualityGuide,
} from "../_shared/dialogueContext.ts";
import { buildThemeAnchorGuide } from "../_shared/themePalette.ts";
import {
  jsonBadRequest,
  responseFromZodError,
  storyQuestionsBodySchema,
} from "../_shared/validateRequestBody.ts";

/**
 * Story Questions Generator v4.1
 * 
 * 리팩토링된 버전:
 * - 프롬프트 모듈 분리 (_shared/prompts/questions.ts)
 * - 상수 중앙화 (_shared/constants.ts)
 * - 타입 통합 (_shared/types.ts)
 */

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  // Sprint 3.3 진단 — 실측 telemetry (production 영향 0, console.log만)
  const t0 = Date.now();

  try {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return jsonBadRequest("body: Invalid JSON", [
        { path: "body", message: "Request body must be valid JSON" },
      ]);
    }

    const parsedBody = storyQuestionsBodySchema.safeParse(raw);
    if (!parsedBody.success) {
      return responseFromZodError(parsedBody.error);
    }

    const {
      previousAnswers,
      currentQuestionNumber,
      totalQuestions,
      character,
      storyTitle,
      storyTheme,
      storyLevel,
      childName,
      variationSeed,
    } = parsedBody.data;

    const totalQ =
      typeof totalQuestions === "number" && totalQuestions > 0
        ? totalQuestions
        : DEFAULT_GUIDED_QUESTION_COUNT;
    const currentPhase = getChatPhase(currentQuestionNumber, totalQ, storyLevel);
    console.log(`=== Question ${currentQuestionNumber}/${totalQ} | Phase ${currentPhase} | Level ${storyLevel} ===`);

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const isFirstQuestion = currentQuestionNumber === 1;
    const isLastQuestion = currentQuestionNumber === totalQ;

    // 대화 엔진 강화 flag (OFF=현 라이브와 byte-동일, 결제 전 무료구간이라 즉시 롤백 가능)
    const enrichment = isDialogueEnrichmentEnabled();
    // Companion 여부는 systemPrompt 스왑보다 먼저 확정 (hoisted).
    const companionOn = isCompanionChatEnabled();
    // Sprout-first: companion-native는 Sprout만. Strong은 flag ON이어도 현행(OFF 동작).
    const companionNative = companionOn && storyLevel === "sprout";

    // Build prompt context
    const promptContext: QuestionPromptContext = {
      character: character || { name: '주인공' },
      level: storyLevel,
      theme: storyTheme || 'adventure',
      currentQuestionNumber,
      totalQuestions: totalQ,
      currentPhase,
      previousAnswers,
      storyTitle,
      isFirstQuestion,
      isLastQuestion,
      enrichment,
    };

    // Sprint 3.3.1 — Prompt caching 활성화:
    //   system: 정적 base (~1,300 tokens, level별 stable prefix) → OpenAI 자동 cache 적용
    //   user:   기존 dynamic prompt + supplement + format (변동 부분)
    // Risk note: 기존 buildQuestionSystemPrompt 출력이 user role로 이동.
    //   LLM 행동 약간 변동 가능 (~10% risk); 검증 룰 보존, 빠른 rollback 가능.
    const systemPrompt = companionNative
      ? buildCompanionSystemBase(storyLevel)
      : buildStaticQuestionSystemBase(storyLevel);
    const dynamicGuidance = buildQuestionSystemPrompt(promptContext);
    const formatPrompt = isLastQuestion
      ? storyLevel === "sprout"
        ? "지금은 **마지막 질문**이야. 이야기 안에 머물러서 주인공의 **마지막 행동 장면**을 물어봐. 새로운 모험·인물·장소 없이 따뜻한 마무리만. **장면 1문장 + 마지막 행동 질문 1문장** (총 2문장, 물음표 1번, ①② 금지). '제일 좋았던 게 뭐야?', '어떤 기분이었어?' 같은 회고 질문 절대 금지."
        : "지금은 **마지막 질문**이야. 이야기 안에 머물러서 주인공의 **마지막 행동 장면**을 물어봐. 새로운 모험·인물·장소 없이 따뜻한 마무리만. **장면 2문장 + 마지막 행동 질문 1문장** (총 3문장, 물음표 1번, ①② 금지). 현실 회고·교훈 총정리 질문 절대 금지."
      : storyLevel === "sprout"
        ? "지금 아이에게 보일 응답을 작성해줘. **장면 1문장 + 열린 질문 1문장** (총 2문장, 물음표 1번, ①② 금지)."
        : "지금 아이에게 보일 응답을 작성해줘. **장면 2문장 + 열린 질문 1문장** (총 3문장, 물음표 1번, ①② 금지).";

    const lastAnswer =
      Array.isArray(previousAnswers) && previousAnswers.length > 0
        ? String(previousAnswers[previousAnswers.length - 1]?.answer ?? "")
        : "";
    const keywords = extractKeywordsFromAnswer(lastAnswer);
    const answerEndingType = detectAnswerEndingType(lastAnswer);
    const previousQuestions = Array.isArray(previousAnswers)
      ? previousAnswers.map((a: { question?: string }) => String(a?.question ?? ""))
      : [];
    const supplements = buildQuestionUserSupplements({
      level: storyLevel,
      theme: storyTheme || "adventure",
      currentPhase,
      currentQuestionNumber,
      totalQuestions: totalQ,
      isFirstQuestion,
      isLastQuestion,
      keywords,
      answerEndingType,
      previousQuestions,
      enrichment,
    });
    // M2(Path B) — 이야기 기억판: 질문·힌트가 *같은* 결정론 요약을 보게 해 드리프트·단조 반복 방지.
    // 동적(user) 부분에만 주입 → 정적 system base 캐시 보존.
    // 주의: coveredIntents는 의도적 미전달(deferred) — PHASE_INTENT 로테이션 재계산은 enrichment 단계에서.
    //   M2는 메커니즘 확립 + usedOpeners 공유가 목적이고, 실제 드리프트 해소는 M3(hints에 같은 렌더)에서 완성.
    const memChar = (character ?? {}) as { name?: string; type?: string; dream?: string };
    const storyMemoryBlock = renderStoryMemoryForPrompt(
      buildDeterministicStoryMemory({
        protagonistName: memChar.name ?? "주인공",
        protagonistType: memChar.type ?? "주인공",
        theme: storyTheme || "adventure",
        level: storyLevel,
        phase: currentPhase,
        questionNumber: currentQuestionNumber,
        previousQuestions,
      }),
    );
    // 리서치3 — 창작형 질문: 네비게이션("어디로/어떻게") 대신 열린형·만약에·궁금·감각·내면.
    const creativeGuide = buildCreativeQuestionGuide(storyLevel);
    // 대화 엔진 강화 (flag ON): 누적 답변 원문 + 회상/인과 + 산문 품질을 동적(user)부에 주입.
    //   질문 엔진은 기존에 직전 답만 능동 사용 → 누적 주입으로 문제4·5·#12·#13·#16 해소.
    //   OFF면 enrichmentBlock="" → 기존 baseUserContent와 byte-동일. 정적 base 무수정=캐싱 보존.
    const enrichmentBlock = enrichment
      ? `${buildThemeAnchorGuide(storyTheme || "adventure", storyLevel)}\n\n${renderRecentAnswersForPrompt(previousAnswers, storyLevel)}\n\n${buildRecallCausalityGuide(storyLevel)}\n\n${buildNarrativeQualityGuide(storyLevel, { isLastQuestion })}\n\n`
      : "";
    // Sprint 3.3.1 — dynamic 부분 (캐릭터, 이전 답변, phase guide 등)을 user role에 합성
    const dynamicSuffix = supplements ? `${formatPrompt}\n\n${supplements}` : formatPrompt;
    // 선택형 스토리 게임 동행 캐릭터(루비) 페르소나 + 이번 턴 각도 주입 (flag-gated).
    //   OFF(기본) = companionBlock="" → baseUserContent가 기존과 byte-동일. 정적 system base 캐시 무수정.
    //   ⚠️ phaseLocalIndex 사용: totalQ 폴백 함정을 피해 level 자체 문항 수로 phase 재계산.
    //   companionOn은 위에서 hoisted (systemPrompt 스왑과 공유).
    // NOTE: companionBlock(구 buildCompanionGuide 각도패치)는 Sprout companion-native로 대체됨 — Strong companion-native 출시 시 dead-code 정리 후보.
    const companionBlock = companionOn
      ? (() => {
          const { phase, index } = phaseLocalIndex(storyLevel, currentQuestionNumber);
          return buildCompanionGuide({ level: storyLevel, phase, index, childName: childName ?? "", isLastQuestion }) + "\n\n";
        })()
      : "";
    // [변주시드] 게임 상태를 한 번만 파생 — turnGuide 조립(아래 IIFE, 선언 즉시 실행)과
    //   Q1 배경 verbatim 검증이 같은 배경을 봄. ⚠️ baseUserContent보다 반드시 먼저 선언(TDZ).
    const companionState = companionNative
      ? deriveGameState(previousAnswers, storyTheme || "adventure", variationSeed ?? 0)
      : null;
    const baseUserContent = companionNative
      ? (() => {
          // 선택-기반 게임(커밋 C): 비트 스케줄 + 팔레트 + 파생 상태(goal/helper/background)를 주입.
          const gameState = companionState!;
          const turnGuide = buildCompanionTurnGuide({
            questionNumber: currentQuestionNumber,
            heroName: memChar.name ?? "주인공",
            childName: childName ?? "",
            theme: storyTheme || "adventure",
            state: gameState,
            isLastQuestion,
            // [P9] 이전 답 전체 — 재탕 금지+콜백 (recent 4턴 창 밖 회귀 방지, judge Q9 실측).
            allChoices: previousAnswers.map((a) => String(a?.answer ?? "")),
            // [변주시드] goal/helper 후보 로테이션 (배경은 gameState가 반영).
            variationSeed: variationSeed ?? 0,
          });
          // [Phase 1a] companion 전용 렌더러 — 캐릭터 자기 직전 say까지 포함(상태-기억상실 방지).
          //   공유 renderRecentAnswersForPrompt는 non-companion(OFF/Strong)용으로 그대로 둠(byte-동일).
          const recent = renderCompanionRecent(previousAnswers, storyLevel);
          // lean: 옛 dynamicGuidance·enrichmentBlock·creativeGuide·dynamicSuffix 주입 안 함(교체).
          return `${recent ? recent + "\n\n" : ""}${turnGuide}`;
        })()
      : `${storyMemoryBlock}\n\n${enrichmentBlock}${companionBlock}${creativeGuide}\n\n${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;

    let question = "";
    let lastValidationReasons: string[] = [];

    // goal/helper 비트 verbatim 계약 옵션 — 프롬프트(turnGuide)와 같은 목록으로 검증.
    // 매칭 실패 시 validation issue → attempt 2 재작성 지시로 자기교정 (fail-open 유지).
    const companionVerbatimOptions = companionNative
      ? verbatimValueOptionsForBeat(currentQuestionNumber, storyTheme || "adventure")
      : undefined;

    let lastAttemptFetchMs = 0;
    let totalAttempts = 0;

    // companionNative: 2 attempts (JSON self-conformance). non-companion: 2 attempts (unchanged).
    const maxAttempts = 2;
    // best-of tracking: companionNative only (D1 single-call: {say[], choices[{display,value}], hintType}).
    // INVARIANT: say and choices MUST come from the SAME attempt (they were generated together
    // in one JSON call). Never mix say from attempt N with choices from attempt M — always store
    // the atomic {say, choices, hintType} triple together and pick the attempt with fewest issues.
    let best: {
      say: string[]; // full bubble array from ONE attempt
      choices: CompanionChoice[] | null; // null = attempt produced no valid choices
      hintType: string;
      issues: number;
    } = { say: [], choices: null, hintType: "direction", issues: Infinity };
    // companionNative: true once an attempt yields a fully-valid {say, choices} atomic pair
    // (used to break the loop and to select the D1 response shape below).
    let companionResolved = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      totalAttempts = attempt;
      const userContent =
        attempt === 1
          ? baseUserContent
          : `${baseUserContent}\n\n${buildRetryInstruction(lastValidationReasons)}`;

      const tFetchStart = Date.now();
      // [SR-4] response_format: json_object only for companionNative — do NOT leak to non-companion.
      const requestBody: Record<string, unknown> = {
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        temperature: attempt === 1 ? 0.8 : 0.65,
        max_completion_tokens: 350,
      };
      if (companionNative) {
        requestBody.response_format = { type: "json_object" };
      }
      const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeoutMs: 30_000,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("OpenAI API error (story-questions):", response.status, errorText);
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      lastAttemptFetchMs = Date.now() - tFetchStart;
      console.log(`[story-questions] attempt=${attempt} openai_ms=${lastAttemptFetchMs}`);
      const rawContent = data.choices?.[0]?.message?.content?.trim();

      if (!rawContent) {
        throw new Error("No question generated by OpenAI");
      }

      if (companionNative) {
        // [D1/④] Parse the single-call JSON: { say: string[], choices: [{display,value}], hintType }.
        let parsed: { say?: unknown; choices?: unknown; hintType?: unknown } | null = null;
        try {
          parsed = JSON.parse(rawContent);
        } catch {
          console.warn(`story-questions: attempt ${attempt} JSON.parse failed`, rawContent.slice(0, 200));
          lastValidationReasons = ["JSON parse failed"];
          continue; // parse failure → next attempt (never 500 here)
        }

        if (!parsed || typeof parsed !== "object") {
          lastValidationReasons = ["JSON parsed to non-object"];
          continue;
        }

        // say = string bubble array; coerce/filter defensively (best-of picks fewest issues).
        const say = Array.isArray(parsed.say)
          ? parsed.say.map((s) => String(s)).filter((s) => s.trim().length > 0)
          : [];
        if (say.length === 0) {
          console.warn(`story-questions: attempt ${attempt} missing/empty 'say' array`);
          lastValidationReasons = ["say must be a non-empty string array"];
          continue;
        }

        // choices = [{display,value}] — normalize into typed shape (validator checks contract).
        const rawChoices = Array.isArray(parsed.choices) ? parsed.choices : [];
        const choices: CompanionChoice[] = rawChoices.map((c) => {
          const rec = (c ?? {}) as Record<string, unknown>;
          return {
            display: typeof rec.display === "string" ? rec.display : "",
            value: typeof rec.value === "string" ? rec.value : "",
          };
        });
        const parsedHintType = parsed.hintType;
        const hintType = typeof parsedHintType === "string" && parsedHintType.trim()
          ? parsedHintType
          : "direction";

        // [D3] Validate the say[]/choices atomic pair via the companion contract validator (Task 5).
        //   goal/helper 비트는 verbatim value 계약도 함께 검증 (resolveGoalIndex/D10 매칭 보호).
        //   [R1] lastAnswer 반영 + [R4] 완결 행동구(verbatim 비트 제외) — judge/실측 후속.
        const validation = validateCompanionOutput(say, choices, memChar.name ?? "주인공", {
          verbatimValueOptions: companionVerbatimOptions,
          lastAnswer,
          requireActionValues: !companionVerbatimOptions,
          // [S3] helper 비트: 카드의 두 후보(구체 명사)가 장면에 먼저 등장해야 함.
          requireChoiceReferentsInSay: beatFor(currentQuestionNumber).src === "helper",
          // [변주시드] Q1: 배경명 verbatim — 역파생(상태·mustInclude)이 이 리터럴에 의존.
          requireBackgroundInSay:
            currentQuestionNumber === 1 ? companionState?.background : undefined,
        });

        if (validation.valid) {
          // Fully valid — keep this attempt's atomic {say, choices, hintType} triple and stop.
          best = { say, choices, hintType, issues: 0 };
          companionResolved = true;
          break;
        }

        // Track best-of: fewest validation issues wins.
        // INVARIANT: store say+choices as a PAIR from the SAME attempt — never mix attempts.
        // choices are carried only if the pair itself is retained (same-attempt invariant).
        if (validation.issues.length < best.issues) {
          best = { say, choices, hintType, issues: validation.issues.length };
        }
        lastValidationReasons = validation.issues;
        console.warn(`story-questions: attempt ${attempt} failed companion validation`, lastValidationReasons);
      } else {
        // Non-companion path — byte-identical to before.
        const candidate = rawContent;
        const validation = validateGeneratedStoryQuestion({
          text: candidate,
          keywords,
          isFirstQuestion,
          isLastQuestion,
          phase: currentPhase,
          lastAnswerPlain: lastAnswer,
          level: storyLevel,
          previousQuestions,
          enrichment,
          companionNative: false,
          heroName: memChar.name ?? undefined,
        });

        if (validation.ok) {
          question = candidate;
          break;
        }

        // OFF/Strong: original fail-open — ship last candidate on final attempt.
        if (attempt === maxAttempts) {
          question = candidate;
          console.warn("story-questions: validation failed after retry", validation.reasons);
        } else {
          lastValidationReasons = validation.reasons;
          console.warn(`story-questions: attempt ${attempt} failed validation`, validation.reasons);
        }
      }
    }

    if (companionNative) {
      // [D1] Map the best atomic {say, choices, hintType} triple to the response shape.
      //   - valid best (resolved OR best-of) with 2 choices → { question, sayBubbles, hints, hintType }
      //   - otherwise → { question } only (say join), so the frontend SR-1 guard auto-falls-back.
      // best.say/best.choices always come from the SAME attempt (atomic invariant above).
      const mapped = mapCompanionResponse(best.say, best.choices, best.hintType);
      if (!mapped.question) {
        throw new Error("No question generated by OpenAI");
      }
      if (!companionResolved) {
        console.warn("story-questions: no companion attempt fully passed — shipping best-of candidate", {
          issues: best.issues,
        });
      }
      console.log("Generated question:", mapped.question);
      const totalMs = Date.now() - t0;
      console.log(`[story-questions] TOTAL_ms=${totalMs} attempts=${totalAttempts} last_openai_ms=${lastAttemptFetchMs} level=${storyLevel} qNum=${currentQuestionNumber}`);
      // additive fields (sayBubbles/hints/hintType) present only when best is a valid atomic pair.
      return successResponse(mapped);
    }

    // ── Non-companion (OFF/Strong) — byte-identical to before ──
    if (!question) {
      throw new Error("No question generated by OpenAI");
    }

    console.log("Generated question:", question);

    // Sprint 3.3 진단 telemetry
    const totalMs = Date.now() - t0;
    console.log(`[story-questions] TOTAL_ms=${totalMs} attempts=${totalAttempts} last_openai_ms=${lastAttemptFetchMs} level=${storyLevel} qNum=${currentQuestionNumber}`);

    return successResponse({ question });
  } catch (error) {
    console.error("Error in story-questions function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate question",
      500,
    );
  }
});
