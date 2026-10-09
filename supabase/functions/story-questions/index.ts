import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  isPaidGatedQuestion,
  isPrewarmSuppressed,
  verifyChatPaid,
  CHAT_PAYWALL_ERROR,
} from "../_shared/chatPaywallGate.ts";
import { handleCors } from "../_shared/cors.ts";
import { pingResponse } from "../_shared/pingProbe.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { nameHeadCount } from "../_shared/tts/ttsHelpers.ts";
import { getChatPhase, DEFAULT_GUIDED_QUESTION_COUNT } from "../_shared/types.ts";
import {
  buildQuestionSystemPrompt,
  buildStaticQuestionSystemBase,
  buildQuestionUserSupplements,
  buildCreativeQuestionGuide,
  renderCompanionRecent,
  type QuestionPromptContext,
} from "../_shared/prompts/index.ts";
import {
  buildRetryInstruction,
  extractKeywordsFromAnswer,
  validateGeneratedStoryQuestion,
  validateCompanionSayV2,
} from "../_shared/storyQuestionValidation.ts";
import { mapCompanionResponse } from "../_shared/companionResponse.ts";
import { detectAnswerEndingType } from "../_shared/answerAnalysis.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  buildDeterministicStoryMemory,
  renderStoryMemoryForPrompt,
} from "../_shared/storyMemory.ts";
import {
  isDialogueEnrichmentEnabled,
  isCompanionChatEnabled,
  isCompanionLlmEnabled,
  isChatPaywallQ3Enabled,
} from "../_shared/featureFlags.ts";
import { buildCompanionGuide, phaseLocalIndex } from "../_shared/companionChat.ts";
import { deriveGameStateV2 } from "../_shared/prompts/companionGameState.ts";
import { renderAuthoredTurn } from "../_shared/prompts/companionTemplates.ts";
import { nextTurnPrewarmCandidates } from "../_shared/prompts/turnPrewarm.ts";
import { deriveCompanionCast } from "../_shared/prompts/companionCast.ts";
import { coverArtFor } from "../_shared/prompts/companionCoverArt.ts";
import { coverOnlyHelpeeFor } from "../_shared/prompts/companionCoverCrisis.ts";
import { BEATS_SPROUT } from "../_shared/prompts/companionBeats.ts";
import { buildGarnishPrompts } from "../_shared/prompts/companionQuestion.ts";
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
import { guardPaidCall, CHAT_LLM_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import { resolveStoryLevel } from "../_shared/storyLevelPolicy.ts";
import { resolveChatLanguage } from "../_shared/chatLanguage.ts";

/**
 * Story Questions Generator v4.1
 *
 * 리팩토링된 버전:
 * - 프롬프트 모듈 분리 (_shared/prompts/questions.ts)
 * - 상수 중앙화 (_shared/constants.ts)
 * - 타입 통합 (_shared/types.ts)
 */

serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
  const cors = handleCors(req);
  if (cors) return cors;

  // 🔴 외부 감시용 생존 신호. `req.json()`보다 **먼저**여야 한다(pingProbe.ts 불변식).
  const ping = pingResponse(req);
  if (ping) return ping;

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

    // ── 비용 가드 [P0-1] — 검증 통과 직후, 유료 LLM 호출 **전**.
    //    챗 질문 생성 — 책 1권에 10회 + 홈 진입 warmup까지 붙는 최다 호출 경로.
    //    verify_jwt=false라 무인증 도달이 가능하고 건당 실과금이다(프로덕션 실측 확인).
    //    잘못된 요청은 위 zod에서 이미 걸러졌으므로 예산을 소모하지 않는다.
    const rlBlocked = await guardPaidCall(req, "llm-chat", CHAT_LLM_LIMITS_DEFAULT, "CHAT_RL");
    if (rlBlocked) return rlBlocked;

    // ── [Q3 페이월] 유료 구간 게이트 — 레이트리밋 직후, 유료 LLM 호출 **전**.
    //    플래그 OFF면 이 블록 전체가 no-op이고 현행과 byte-동일하다.
    if (isPaidGatedQuestion(parsedBody.data.currentQuestionNumber, isChatPaywallQ3Enabled())) {
      const paywalled = () => errorResponse(CHAT_PAYWALL_ERROR, 403);

      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!supabaseUrl || !serviceKey || !anonKey) {
        console.error("[story-questions] paywall gate: env missing — fail closed");
        return paywalled();
      }

      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      // 세션이 없으면 결제 상태를 알 수 없다 → 미결제로 본다(fail closed).
      if (userErr || !user) return paywalled();

      const verdict = await verifyChatPaid(
        createClient(supabaseUrl, serviceKey),
        user.id,
        parsedBody.data.storyId,
      );
      // 미결제·미소유·조회실패를 **같은 응답**으로 준다 — 책의 존재를 노출하지 않는다.
      if (!verdict.ok) return paywalled();
    }

    const {
      previousAnswers,
      currentQuestionNumber,
      totalQuestions,
      character,
      storyTitle,
      storyTheme,
      storyLevel: rawStoryLevel,
      childName,
      variationSeed,
      language: rawLanguage,
    } = parsedBody.data;
    // [보안 P1-8] 연령 레벨은 서버가 확정한다 — 클라 값을 그대로 쓰면 "strong" 한 줄로
    // LLM 0콜 경로가 최대비용 경로로 바뀐다. 근거는 storyLevelPolicy.ts.
    const storyLevel = resolveStoryLevel(rawStoryLevel);
    // [영어 챗 P0] 챗 언어도 **서버가 확정한다**(storyLevel과 같은 이유 — 클라 값을 그대로
    //   믿으면 flag를 우회한다). flag OFF면 여기서 "ko"로 떨어져 현행과 byte-동일해진다.
    const chatLanguage = resolveChatLanguage(rawLanguage);
    const totalQ =
      typeof totalQuestions === "number" && totalQuestions > 0
        ? totalQuestions
        : DEFAULT_GUIDED_QUESTION_COUNT;
    const currentPhase = getChatPhase(currentQuestionNumber, totalQ, storyLevel);
    console.log(`=== Question ${currentQuestionNumber}/${totalQ} | Phase ${currentPhase} | Level ${storyLevel} ===`);

    // 익명 퍼널 카운터(F4) — q1은 제외한다: 홈 진입 warmup이 q1 요청을 쏘므로(위 주석)
    // q1 카운트는 오염된다. 퍼널 진입 지표는 chat_q2(첫 답변 후)부터가 깨끗하다.
    if (Number.isInteger(currentQuestionNumber) && currentQuestionNumber >= 2 && currentQuestionNumber <= 15) {
      skipFunnel || bumpFunnel(`chat_q${currentQuestionNumber}`);
    }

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

    // [보안 2026-07-28 M-4] planOnly 분기 제거. 요청 1건이 (theme,seed) 하나의 5장면 대본 전체
    // (장면 id·극작 역할 라벨·무대·소품·전환·goalVariants의 위기 원문)를 반환해, 무인증 24회
    // 호출로 6테마 전 에피소드 설계도가 나갔다. 프런트 배선은 d49c8caf에서 이미 제거됐고
    // (`refactor(fa): drop scenePlan/planOnly frontend wiring`) 소비부는 0건이었다.

    // [완전저작 spec 2026-07-07] companion 턴 — 저작 팔레트 결정론 조립. 챗 턴 LLM 0콜
    //   (COMPANION_LLM=on일 때만 additive 양념 1콜 — 실패 시 조용히 생략, 폴백 불필요).
    if (companionNative) {
      const theme = storyTheme || "adventure";
      const seed = variationSeed ?? 0;
      const stateV2 = deriveGameStateV2(previousAnswers, theme, seed);
      const turn = renderAuthoredTurn({
        q: currentQuestionNumber, theme, seed,
        childName: childName ?? "친구", heroName: memChar.name ?? "주인공",
        state: stateV2, language: chatLanguage,
      });
      let say = turn.say;
      if (isCompanionLlmEnabled()) {
        try {
          const { system, user } = buildGarnishPrompts({
            heroName: memChar.name ?? "주인공", childName: childName ?? "친구", theme,
            recentBlock: renderCompanionRecent(previousAnswers, storyLevel), lastResultBubble: say[0] ?? "",
          });
          const tFetchStart = Date.now();
          const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
            timeoutMs: 8_000,
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [{ role: "system", content: system }, { role: "user", content: user }],
              temperature: 0.8,
              max_completion_tokens: 60,
              response_format: { type: "json_object" },
            }),
          });
          lastAttemptFetchMs = Date.now() - tFetchStart;
          totalAttempts = 1;
          if (resp.ok) {
            const d = await resp.json();
            const g = (JSON.parse(d.choices?.[0]?.message?.content ?? "null") as { say?: unknown[] } | null)?.say?.[0];
            if (typeof g === "string" && validateCompanionSayV2([g], memChar.name ?? "주인공", { lastAnswer }).valid) {
              say = [...say, g];
            }
          }
        } catch { /* additive 양념 — 실패 시 조용히 생략 */ }
      }
      // [간결 확정 2026-07-15] 전 버블 통짜(분할 없음) — 턴당 버블 = say(1~2) + 질문 = 2~3개(Q10=4).
      //   구 2026-07-13 절충(say 마지막만 2조각 분할)은 버블 수 축소 목표로 폐지 — 통짜가 TTS 튜플
      //   캐시 계약(ADR-0011)까지 굳어져 분할 복원 가능성 소멸, splitIntoBalancedPair는 삭제됨(2026-07-17).
      //   ⚠️ COMPANION_LLM(garnish) ON이면 say에 +1버블 — 상한 가드는 flag OFF 조립 기준.
      const sayBubbles = [...say, turn.questionBubble];
      const mapped = mapCompanionResponse(sayBubbles, turn.choices, "direction");
      // [초상 선생성 2026-07-20] 조연 정체를 프론트에 실어 보낸다 — 프론트가 채팅 중 조연 초상을
      //   미리 그려두면 미리보기에서 이미지 2번 직렬(초상→페이지)이 사라진다.
      //   설계: docs/superpowers/specs/2026-07-20-preview-latency-design.md §4-A
      //   ⚠️ 조력자 비트가 **답변된 뒤에만** 싣는다 — 그 전엔 팔레트 기본값으로 폴백되어
      //      아이가 실제로 고를 조연과 다른 인물을 미리 그릴 수 있다.
      //   ⚠️ heroName에 `?? "주인공"` 같은 폴백을 붙이지 말 것 — chat-summary-titles가
      //      character?.name을 그대로 넘기므로, 폴백이 다르면 trait의 이름 치환이 갈린다.
      const helperBeatQ = BEATS_SPROUT.find((b) => b.src === "helper")?.q ?? 4;
      const cast = previousAnswers.length >= helperBeatQ
        ? deriveCompanionCast(theme, previousAnswers, seed, memChar.name)
        : undefined;
      // [표지=목표 반영 2026-08-01] **표지에 조연이 서는 목표**에 한해 조연 정체를 한 턴 앞당겨 보낸다.
      //
      // 왜 `cast`에 섞지 않고 별도 필드인가: `cast`의 의미(Q8 초상 프리페치 트리거)를 건드리면
      //   사물 목표까지 초상 생성이 Q8→Q4로 당겨져 **중도 이탈자 몫 이미지 비용**이 늘어난다
      //   (PORTRAIT_PREFETCH_AFTER_QUESTION=8이 존재하는 바로 그 이유). 새 필드는 이 목표들에만
      //   실리므로 나머지 경로는 바이트 동일하다.
      // 왜 Q3에 확정 가능한가: helpee는 **아이가 고르지 않는다** — 목표(Q3)가 정한다
      //   (deriveCompanionCast에서 goalOpt가 소스, helper는 state.helperId로 분리).
      //   helper를 앞당기면 안 되는 이유(아이가 Q4에서 고르기 전엔 팔레트 기본값 폴백)와 무관하다.
      // 소비처는 표지 참조 초상 첨부 하나다 — **참조 없이 조연을 그리면 시그니처가 사라진다**(실측).
      // [곤경 표지 2026-08-02] 팔레트에 없는 곤경 대상(사람 친구·다친 새)은 **표지 전용 정의**에서
      //   온다 — 본편 팔레트를 건드리지 않아 영향 반경이 표지로 한정된다(companionCoverCrisis.ts).
      //   프런트 프리페치는 {name, trait}만 쓰므로 두 출처의 모양이 호환된다.
      const coverHelpee = coverArtFor(stateV2.goalId)?.helpee
        ? (cast ?? deriveCompanionCast(theme, previousAnswers, seed, memChar.name)).helpee
        : coverOnlyHelpeeFor(stateV2.goalId) ?? undefined;
      // [보안 7단계 P1-13] 질문 원문에는 subNameTokens로 **아이 실명이 치환**돼 있다
      // (팔레트에 {이름} 계열 토큰 111개). 내용 대신 길이만 남긴다 — 진단 가치는 유지된다.
      console.log("Generated question:", mapped.question.length, "chars");
      console.log(`[story-questions] TOTAL_ms=${Date.now() - t0} authored=1 garnish=${totalAttempts} level=${storyLevel} qNum=${currentQuestionNumber}`);
      // 순수 추가 필드 — 구 프론트는 무시하고, 신 프론트는 없으면 현행대로 동작한다(배포 순서 무관).
      /**
       * [ADR-0041 선굽기] **다음 턴**이 이름에 종속되면 그 후보 버블들을 함께 내려보낸다.
       * 클라가 이번 턴이 재생되는 동안 미리 구워 두면 다음 턴이 캐시 히트가 된다.
       *
       * 팔레트가 서버에만 있어 클라는 «이 선택지를 고르면 다음 턴이 무엇인가»를 모른다.
       * 이름 무관 턴은 씨딩 코퍼스가 덮으므로 후보가 비어 나가고(대부분의 턴), 실측상
       * 채워지는 건 Q2→Q3·Q7→Q8 두 자리뿐이며 각각 2건이다.
       */
      const nextQ = currentQuestionNumber + 1;
      // 🔴 [Q3 페이월 Fix round 1 — Finding 1] prewarm도 콘텐츠 경로다. 여기서 다음 턴
      // (q=nextQ)의 버블 **원문**을 실제로 렌더해 이번(현재 질문) 응답에 실어 보낸다 — 본문
      // 게이트는 currentQuestionNumber만 보므로 nextQ가 유료 구간이면 그 원문이 결제 없이
      // 새 나간다. 오늘은 이름 종속 문항이 Q1뿐이라 nextQ>=4에서 후보가 항상 비어 우연히
      // 무해하지만, 저작이 바뀌어 Q4 버블에 이름 토큰이 들어가는 순간 새는 경로가 된다.
      // `isPrewarmSuppressed`를 "이미 항상 비니까"로 지우지 말 것 — 플래그 OFF면 이 판정은
      // 항상 false라 아래 조건식은 `nextQ <= totalQ`와 byte-동일하게 남는다.
      const nextQSuppressed = isPrewarmSuppressed(nextQ, isChatPaywallQ3Enabled());
      const prewarmTurns = nextQ <= totalQ && !nextQSuppressed
        ? nextTurnPrewarmCandidates(
          {
            deriveState: (answers) => deriveGameStateV2(answers as typeof previousAnswers, theme, seed),
            render: ({ state, childName: cn, heroName: hn }) =>
              renderAuthoredTurn({ q: nextQ, theme, seed, childName: cn, heroName: hn, state, language: chatLanguage }),
          },
          {
            childName: childName ?? "친구",
            heroName: memChar.name ?? "주인공",
            nextAnswerSets: turn.choices.map((c) => [
              ...previousAnswers,
              { question: turn.questionBubble, answer: c.value, optionId: c.id },
            ]),
          },
        )
        : [];

      /**
       * [Q1 무음] 이 턴의 음성을 «앞머리 / 꼬리» 두 take으로 가를 지점(없으면 필드 자체를 안 싣는다).
       *
       * 서버가 판정해 내려보내는 이유: 같은 경계를 씨더와 프런트가 **각자 유도하면 갈린다** —
       * 씨더가 구워 둔 꼬리를 프런트가 다른 경계로 조회해 캐시가 통째로 빗나가는 결함 클래스다
       * (ADR-0041에서 실제로 터졌다). 판정은 `nameHeadCount` 한 곳에서만 나온다.
       * 프런트가 이 필드를 모르면 종전대로 통짜 한 take으로 재생한다(하위 호환).
       */
      const turnSplit = nameHeadCount(sayBubbles, childName);

      /**
       * [영어 챗 P5] **이 턴을 실제로 어느 언어로 지었는지**를 프런트에 알려 준다.
       *
       * 프런트에도 아이에게 보이는 문구가 몇 개 남아 있다(게임 앞 한마디·Q10 마무리 —
       * 팔레트가 서버에만 있어 프런트 복사본으로 산다). 그런데 프런트는 `EN_CHAT` 플래그를
       * **모른다** — 시크릿은 Edge에만 있다. 그래서 프런트가 아이가 고른 `language`로 갈리면
       * 🔴 **플래그 OFF일 때 Edge는 한국어를 보내는데 프런트만 영어**가 된다(실측으로 확인).
       *
       * 강등 판정은 `resolveChatLanguage` 한 곳에서만 내리고, 그 **결과**를 실어 보낸다.
       * 「같은 판정을 양쪽이 각자 유도하면 갈린다」는 바로 위 `turnSplit`과 같은 이유다.
       *
       * `ko`면 필드를 아예 안 싣는다 — 한국어 응답은 바이트 동일하게 남는다.
       */
      return successResponse({
        ...mapped,
        ...(cast ? { cast } : {}),
        ...(coverHelpee ? { coverHelpee } : {}),
        ...(prewarmTurns.length ? { prewarmTurns } : {}),
        ...(turnSplit ? { turnSplit } : {}),
        ...(chatLanguage !== "ko" ? { chatLanguage } : {}),
        /**
         * 🔴 [ADR-0053 §2.5] **게이트 상태를 프런트에 알려 준다.**
         *
         * 로그인 벽이 페이월 안으로 옮겨가면(ADR-0053), 프런트는 「벽을 걷어도 되는가」를
         * 판정해야 한다. 그 판정의 진실은 **이 시크릿**이고 프런트는 그것을 모른다 —
         * `VITE_CHAT_PAYWALL_Q3`는 문구 플래그라 둘은 독립이다. 프런트 플래그만 보고 벽을
         * 걷으면 「프런트 ON + 여기 미설정」에서 **Q5~Q10이 무인증·무료**로 열린다(1인 268원).
         *
         * 그래서 서버가 말하고 프런트는 확인 전까지 벽을 유지한다(fail-closed).
         * 「같은 판정을 양쪽이 각자 유도하면 갈린다」 — 바로 위 `chatLanguage`·`turnSplit`과
         * 같은 이유·같은 처방이다.
         *
         * ⚠️ **조건부로 싣지 않는다.** 형제 필드들과 달리 값이 `false`여도 키를 남긴다 —
         * 프런트가 「Edge OFF」와 「아직 안 물어봄」을 구분해야 하기 때문이다. 둘을 합치면
         * «켰는데 안 켜진다»의 원인을 응답만 보고 가릴 수 없다.
         */
        chatPaywallOn: isChatPaywallQ3Enabled(),
      });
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
      // [2026-07-30 감사 F6 판정: 의도적 유지] validateGeneratedStoryQuestion은 전 항목이
      // 품질/형식 프록시(칭찬 금지·문장 수·물음표 개수 등)이고 안전 검사는 0 — 안전은
      // buildSafetyRules가 프롬프트 측에서 담당. 형식이 어긋난 질문이라도 내보내는 것이
      // 아이 챗 중간에 500을 던지는 것보다 낫다(graceful degradation). fail-closed 전환 금지.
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

    // [보안 7단계 P1-13] LLM 경로도 아이 이름을 되뱉을 수 있다 — 길이만 남긴다.
    console.log("Generated question:", question.length, "chars");

    // Sprint 3.3 진단 telemetry
    const totalMs = Date.now() - t0;
    console.log(`[story-questions] TOTAL_ms=${totalMs} attempts=${totalAttempts} last_openai_ms=${lastAttemptFetchMs} level=${storyLevel} qNum=${currentQuestionNumber}`);

    // 🔴 [ADR-0053 §2.5] LLM 폴백 경로에도 싣는다. 한쪽만 실으면 폴백으로 떨어진 세션에서
    //    프런트가 «미확인»으로 읽어 벽을 유지한다 — fail-closed라 사고는 아니지만
    //    **기능이 조용히 안 켜지고**, 그 원인을 찾는 값이 이 한 줄보다 크다.
    return successResponse({ question, chatPaywallOn: isChatPaywallQ3Enabled() });
  } catch (error) {
    console.error("Error in story-questions function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate question",
      500,
    );
  }
});
