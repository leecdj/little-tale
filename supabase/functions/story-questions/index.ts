import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { getChatPhase, DEFAULT_GUIDED_QUESTION_COUNT } from "../_shared/types.ts";
import {
  buildQuestionSystemPrompt,
  buildStaticQuestionSystemBase,
  buildQuestionUserSupplements,
  buildCreativeQuestionGuide,
  renderCompanionRecent,
  buildCompanionSystemBaseV2,
  buildCompanionTurnGuideV2,
  type QuestionPromptContext,
} from "../_shared/prompts/index.ts";
import {
  buildRetryInstruction,
  extractKeywordsFromAnswer,
  validateGeneratedStoryQuestion,
  validateCompanionSayV2,
  parseSlots,
} from "../_shared/storyQuestionValidation.ts";
import { mapCompanionResponse } from "../_shared/companionResponse.ts";
import { detectAnswerEndingType } from "../_shared/answerAnalysis.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  buildDeterministicStoryMemory,
  renderStoryMemoryForPrompt,
} from "../_shared/storyMemory.ts";
import { isDialogueEnrichmentEnabled, isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { buildCompanionGuide, phaseLocalIndex } from "../_shared/companionChat.ts";
import { turnFor } from "../_shared/prompts/companionBeats.ts";
import { deriveGameStateV2 } from "../_shared/prompts/companionGameState.ts";
import {
  paletteV2For,
  goalPairForSeed,
  helperPairForSeed,
  challengeSetV2For,
  goalIndexFromId,
} from "../_shared/prompts/companionPalette.ts";
import {
  buildDefaultScenePlan,
  validateScenePlan,
  sceneForTurn,
  buildPlannerSystemPrompt,
  buildPlannerUserPrompt,
} from "../_shared/prompts/companionScenePlan.ts";
import {
  renderTier1Turn,
  renderTier2Turn,
  fallbackSlotsFor,
  type RenderedTurn,
} from "../_shared/prompts/companionTemplates.ts";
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

    const memChar = (character ?? {}) as { name?: string; type?: string; dream?: string };

    // ⚠️ companion 턴 조립 블록(아래)이 참조 — non-companion 전용 절(키워드 추출 등)보다 앞서 선언해야
    //   TDZ 없이 companionNative 요청이 안전하게 이 값을 읽는다 (2026-07-05 TDZ 사고 재발 방지).
    const lastAnswer =
      Array.isArray(previousAnswers) && previousAnswers.length > 0
        ? String(previousAnswers[previousAnswers.length - 1]?.answer ?? "")
        : "";

    // companion 분기(아래 두 블록)와 non-companion 공유 attempt telemetry — 두 경로 모두보다 앞서 선언.
    let lastAttemptFetchMs = 0;
    let totalAttempts = 0;

    // [장면 대본] planOnly: 세션 시작 1콜 — 플래너 실패해도 default plan으로 항상 200 (fail-open).
    const planOnly = (parsedBody.data as { planOnly?: boolean }).planOnly === true;
    if (companionNative && planOnly) {
      const theme = storyTheme || "adventure";
      const seed = variationSeed ?? 0;
      const startBackground = paletteV2For(theme).backgrounds[((seed % 4) + 4) % 4];
      let plan = buildDefaultScenePlan(theme, seed);
      try {
        const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
          timeoutMs: 20_000,
          body: JSON.stringify({
            model: "gpt-4o",
            messages: [
              { role: "system", content: buildPlannerSystemPrompt() },
              { role: "user", content: buildPlannerUserPrompt({ theme, seed, heroName: memChar.name ?? "주인공", heroType: memChar.type ?? "주인공", childName: childName ?? "친구", startBackground }) },
            ],
            temperature: 0.7,
            max_completion_tokens: 700,
            response_format: { type: "json_object" },
          }),
        });
        if (resp.ok) {
          const d = await resp.json();
          const parsed = JSON.parse(d.choices?.[0]?.message?.content ?? "null");
          const validated = validateScenePlan(parsed, theme, seed);
          if (validated) plan = validated;
          else console.log("[companion-fallback] tier=A reason=plan-validate-reject");
        } else console.log("[companion-fallback] tier=A reason=planner-http", resp.status);
      } catch (e) {
        console.log("[companion-fallback] tier=A reason=planner-error", String(e).slice(0, 120));
      }
      return successResponse({ scenePlan: plan });
    }

    // [장면 대본] companion 턴 조립 — 코드-렌더 질문/선택지 + LLM say(+slots) + 완전 결정론 폴백.
    if (companionNative) {
      const theme = storyTheme || "adventure";
      const seed = variationSeed ?? 0;
      const turn = turnFor(currentQuestionNumber);
      const plan =
        validateScenePlan((parsedBody.data as { scenePlan?: unknown }).scenePlan, theme, seed) ??
        (() => { if ((parsedBody.data as { scenePlan?: unknown }).scenePlan) console.log("[companion-fallback] tier=A reason=turn-plan-invalid"); return buildDefaultScenePlan(theme, seed); })();
      const stateV2 = deriveGameStateV2(previousAnswers, theme, seed);
      const scene = sceneForTurn(plan, currentQuestionNumber);
      const gi = stateV2.goalId ? goalIndexFromId(stateV2.goalId) ?? 0 : 0;

      // 렌더 재료(코드 결정론) — LLM 결과와 무관하게 항상 준비됨.
      const rendered: RenderedTurn = turn.tier === 1
        ? renderTier1Turn(turn.role, seed, turn.role === "목표선택"
            ? { pair: goalPairForSeed(theme, seed) }
            : turn.role === "조력자선택"
              ? { pair: helperPairForSeed(theme, seed) }
              : { set: challengeSetV2For(theme, gi, turn.role === "위기해결" ? 0 : 1) })
        : renderTier2Turn(turn.role, currentQuestionNumber, seed,
            fallbackSlotsFor(turn.role, theme, seed, scene.props))!;

      // LLM 콜: say(+Tier2 slots)
      const slotKind: "noun" | "verb" | null = turn.tier === 1 ? null : (turn.role === "탐색" ? "noun" : "verb");
      const turnGuide = buildCompanionTurnGuideV2({
        questionNumber: currentQuestionNumber, heroName: memChar.name ?? "주인공",
        childName: childName ?? "", theme, plan, state: stateV2, variationSeed: seed,
      });
      const recent = renderCompanionRecent(previousAnswers, storyLevel);
      const userContentBase = `${recent ? recent + "\n\n" : ""}${turnGuide}`;

      let say: string[] | null = null;
      let liveTurn: RenderedTurn = rendered;
      let reasons: string[] = [];
      for (let attempt = 1; attempt <= 2; attempt++) {
        totalAttempts = attempt;
        try {
          const tFetchStart = Date.now();
          const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
            timeoutMs: 30_000,
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [
                { role: "system", content: buildCompanionSystemBaseV2() },
                { role: "user", content: attempt === 1 ? userContentBase : `${userContentBase}\n\n${buildRetryInstruction(reasons)}` },
              ],
              temperature: attempt === 1 ? 0.8 : 0.65,
              max_completion_tokens: 300,
              response_format: { type: "json_object" },
            }),
          });
          lastAttemptFetchMs = Date.now() - tFetchStart;
          if (!resp.ok) { reasons = [`openai ${resp.status}`]; continue; }
          const d = await resp.json();
          const parsed = JSON.parse(d.choices?.[0]?.message?.content ?? "null") as { say?: unknown; slots?: unknown } | null;
          const bubbles = Array.isArray(parsed?.say) ? parsed!.say.map(String).filter((x) => x.trim()) : [];
          const v = validateCompanionSayV2(bubbles, memChar.name ?? "주인공", { lastAnswer });
          if (!v.valid) { reasons = v.issues; console.warn("companion sayV2 invalid", v.issues); continue; }
          say = bubbles;
          if (slotKind) {
            const slots = parseSlots(parsed?.slots, slotKind);           // [tier=B] 결정론 수리 포함
            const re = slots ? renderTier2Turn(turn.role, currentQuestionNumber, seed, slots) : null;
            if (re) liveTurn = re;
            else console.log("[companion-fallback] tier=B reason=slot-fallback");
          }
          break;
        } catch (e) {
          reasons = [String(e).slice(0, 120)];
        }
      }
      if (!say) {
        // [tier=C] 완전 폴백 턴 — 대본+템플릿만으로 진행 보장.
        console.log("[companion-fallback] tier=C reason=llm-turn-failed", reasons.join("|").slice(0, 160));
        const open = stateV2.lastChoice
          ? `우리가 ${stateV2.lastChoice.slice(0, 20)} 하니까, 이야기가 한 걸음 나아갔어!`
          : `${scene.stage}에 우리가 함께 있어!`;
        say = scene.transitionIn && currentQuestionNumber === scene.turns[0] ? [open, scene.transitionIn] : [open];
      }
      const sayBubbles = [...say, liveTurn.questionBubble];
      const mapped = mapCompanionResponse(sayBubbles, liveTurn.choices, "direction");
      console.log("Generated question:", mapped.question);
      console.log(`[story-questions] TOTAL_ms=${Date.now() - t0} attempts=${totalAttempts} last_openai_ms=${lastAttemptFetchMs} level=${storyLevel} qNum=${currentQuestionNumber}`);
      return successResponse(mapped);
    }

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
    // (companionNative는 위에서 이미 early-return — 이 아래는 항상 OFF/Strong.)
    const systemPrompt = buildStaticQuestionSystemBase(storyLevel);
    const dynamicGuidance = buildQuestionSystemPrompt(promptContext);
    const formatPrompt = isLastQuestion
      ? storyLevel === "sprout"
        ? "지금은 **마지막 질문**이야. 이야기 안에 머물러서 주인공의 **마지막 행동 장면**을 물어봐. 새로운 모험·인물·장소 없이 따뜻한 마무리만. **장면 1문장 + 마지막 행동 질문 1문장** (총 2문장, 물음표 1번, ①② 금지). '제일 좋았던 게 뭐야?', '어떤 기분이었어?' 같은 회고 질문 절대 금지."
        : "지금은 **마지막 질문**이야. 이야기 안에 머물러서 주인공의 **마지막 행동 장면**을 물어봐. 새로운 모험·인물·장소 없이 따뜻한 마무리만. **장면 2문장 + 마지막 행동 질문 1문장** (총 3문장, 물음표 1번, ①② 금지). 현실 회고·교훈 총정리 질문 절대 금지."
      : storyLevel === "sprout"
        ? "지금 아이에게 보일 응답을 작성해줘. **장면 1문장 + 열린 질문 1문장** (총 2문장, 물음표 1번, ①② 금지)."
        : "지금 아이에게 보일 응답을 작성해줘. **장면 2문장 + 열린 질문 1문장** (총 3문장, 물음표 1번, ①② 금지).";

    // (lastAnswer는 위에서 이미 선언 — companion 턴 블록과 공유, TDZ 방지)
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
    // 선택형 스토리 게임 동행 캐릭터(루비) 페르소나 + 이번 턴 각도 주입 (flag-gated, Strong 전용 잔존 경로).
    //   OFF(기본) = companionBlock="" → baseUserContent가 기존과 byte-동일. 정적 system base 캐시 무수정.
    //   ⚠️ phaseLocalIndex 사용: totalQ 폴백 함정을 피해 level 자체 문항 수로 phase 재계산.
    // NOTE: companionBlock(구 buildCompanionGuide 각도패치)는 Sprout companion-native로 대체됨 — Strong companion-native 출시 시 dead-code 정리 후보.
    const companionBlock = companionOn
      ? (() => {
          const { phase, index } = phaseLocalIndex(storyLevel, currentQuestionNumber);
          return buildCompanionGuide({ level: storyLevel, phase, index, childName: childName ?? "", isLastQuestion }) + "\n\n";
        })()
      : "";
    const baseUserContent = `${storyMemoryBlock}\n\n${enrichmentBlock}${companionBlock}${creativeGuide}\n\n${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;

    let question = "";
    let lastValidationReasons: string[] = [];

    // 2 attempts (self-conformance retry).
    const maxAttempts = 2;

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
