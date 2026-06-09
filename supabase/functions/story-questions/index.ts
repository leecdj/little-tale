import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { getChatPhase, DEFAULT_GUIDED_QUESTION_COUNT } from "../_shared/types.ts";
import {
  buildQuestionSystemPrompt,
  buildStaticQuestionSystemBase,
  buildQuestionUserSupplements,
  type QuestionPromptContext,
} from "../_shared/prompts/index.ts";
import {
  buildRetryInstruction,
  extractKeywordsFromAnswer,
  validateGeneratedStoryQuestion,
} from "../_shared/storyQuestionValidation.ts";
import { detectAnswerEndingType } from "../_shared/answerAnalysis.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { parseOpenAISSE } from "../_shared/openaiStream.ts";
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
    };

    // Sprint 3.3.1 — Prompt caching 활성화:
    //   system: 정적 base (~1,300 tokens, level별 stable prefix) → OpenAI 자동 cache 적용
    //   user:   기존 dynamic prompt + supplement + format (변동 부분)
    // Risk note: 기존 buildQuestionSystemPrompt 출력이 user role로 이동.
    //   LLM 행동 약간 변동 가능 (~10% risk); 검증 룰 보존, 빠른 rollback 가능.
    const systemPrompt = buildStaticQuestionSystemBase(storyLevel);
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
      previousQuestions: Array.isArray(previousAnswers)
        ? previousAnswers.map((a: { question?: string }) => String(a?.question ?? ""))
        : [],
    });
    // Sprint 3.3.1 — dynamic 부분 (캐릭터, 이전 답변, phase guide 등)을 user role에 합성
    const dynamicSuffix = supplements ? `${formatPrompt}\n\n${supplements}` : formatPrompt;
    const baseUserContent = `${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;

    // ── 스트리밍 응답 (NDJSON: token/reset/done/error) ──
    // OpenAI를 stream으로 호출해 토큰을 즉시 흘리고, 끝나면 검증.
    // 검증 실패(드묾) 시 reset 후 attempt 2 재생성 → 품질 보존 + 체감속도↑.
    const stream = new ReadableStream({
      async start(controller) {
        const enc = new TextEncoder();
        const send = (obj: unknown) => {
          try { controller.enqueue(enc.encode(JSON.stringify(obj) + "\n")); } catch { /* closed */ }
        };
        let lastValidationReasons: string[] = [];
        try {
          for (let attempt = 1; attempt <= 2; attempt++) {
            if (attempt === 2) send({ type: "reset" });
            const userContent =
              attempt === 1
                ? baseUserContent
                : `${baseUserContent}\n\n${buildRetryInstruction(lastValidationReasons)}`;

            const tFetchStart = Date.now();
            const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${OPENAI_API_KEY}`,
                "Content-Type": "application/json",
              },
              timeoutMs: 30_000, // TTFB 가드 (헤더 도착 후 해제 → 바디 스트림은 자유)
              body: JSON.stringify({
                model: "gpt-4o",
                messages: [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: userContent },
                ],
                temperature: attempt === 1 ? 0.8 : 0.65,
                max_completion_tokens: 350,
                stream: true,
              }),
            });

            if (!response.ok || !response.body) {
              const errorText = response.ok ? "no body" : await response.text();
              console.error("OpenAI API error (story-questions stream):", response.status, errorText);
              send({ type: "error", status: response.status, message: `OpenAI ${response.status}` });
              return;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let acc = "";
            let sseDone = false;
            while (!sseDone) {
              const { value, done } = await reader.read();
              if (done) break;
              const parsed = parseOpenAISSE(buffer, decoder.decode(value, { stream: true }));
              buffer = parsed.buffer;
              for (const tok of parsed.tokens) {
                acc += tok;
                send({ type: "token", v: tok });
              }
              if (parsed.done) sseDone = true;
            }
            console.log(`[story-questions] attempt=${attempt} openai_ms=${Date.now() - tFetchStart} streamed`);

            const candidate = acc.trim();
            if (!candidate) {
              if (attempt === 2) { send({ type: "error", message: "empty" }); return; }
              lastValidationReasons = ["빈 응답"];
              continue;
            }

            const validation = validateGeneratedStoryQuestion({
              text: candidate,
              keywords,
              isFirstQuestion,
              isLastQuestion,
              phase: currentPhase,
              lastAnswerPlain: lastAnswer,
              level: storyLevel,
            });

            if (validation.ok || attempt === 2) {
              if (!validation.ok) {
                console.warn("story-questions: validation failed after retry (shipping)", validation.reasons);
              }
              send({ type: "done", question: candidate });
              console.log(`[story-questions] TOTAL_ms=${Date.now() - t0} attempts=${attempt} level=${storyLevel} qNum=${currentQuestionNumber}`);
              return;
            }

            lastValidationReasons = validation.reasons;
            console.warn(`story-questions(stream): attempt ${attempt} failed validation`, validation.reasons);
          }
        } catch (e) {
          console.error("story-questions stream error:", e);
          send({ type: "error", message: e instanceof Error ? e.message : String(e) });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "application/x-ndjson; charset=utf-8" },
    });
  } catch (error) {
    console.error("Error in story-questions function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate question",
      500,
    );
  }
});
