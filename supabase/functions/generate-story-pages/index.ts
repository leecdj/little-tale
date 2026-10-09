import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import type { 
  WriterLevel, 
  StoryTheme, 
  BookLanguage, 
  MainCharacter,
  PageOutline,
  FactPack,
  PageRole
} from "../_shared/types.ts";
import { 
  buildStorybookSystemPrompt,
  getStorybookToolDefinition,
  LEVEL_SPECS,
  type StorybookPromptContext 
} from "../_shared/prompts/index.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { isStoryGenV2Enabled, isBeatEnrichEnabled, isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { STORYBOOK_PAGE_COUNT } from "../_shared/storyPageCount.ts";
import { climaxRange } from "../_shared/pipeline/storyStructure.ts";
import {
  generateStoryPagesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { guardPaidCall, BOOK_LLM_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
// [계측] PII 0 계약 — 단계 이름만 보낸다. storyId·userId를 넘기지 않는다(funnelCounter.ts 원칙 1).
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { validatePages } from "../_shared/pipeline/pageWriter.ts";
import { selectRepairTargets, buildRepairInstructions, mergeByScore } from "../_shared/pipeline/pageRepair.ts";
import { findRegisterDeviations } from "../_shared/pipeline/postProcessors/registerChecker.ts";
import { findCopyPastePages } from "../_shared/pipeline/postProcessors/copyPasteChecker.ts";
import {
  checkCommitments,
  combinePagesForGate,
  isContiguousFullBook,
  clampPagesToRange,
} from "../_shared/pipeline/commitmentRegistry.ts";
import {
  buildBeatEnricherMessages,
  buildEnricherRequestBody,
  mergeEnrichedBeats,
  checkEnrichSanity,
  enrichTimeoutForRange,
  type EnrichRange,
} from "../_shared/pipeline/beatEnricher.ts";
import { validatePagesV2, v2IssueCountByPage } from "../_shared/pipeline/postProcessors/v2Validators.ts";
import { stripCompanionAddress } from "../_shared/companionChat.ts";
import { resolveStoryLevel } from "../_shared/storyLevelPolicy.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveOwnedStoryId } from "../_shared/storyOwnership.ts";
import {
  requiresTextPaidGate,
  rederiveAuthoredPages,
  freePagesMatch,
  type DbPageRow,
} from "../_shared/paywallText.ts";
import { FREE_PREVIEW_PAGES } from "../_shared/paymentGate.ts";

// [감사 P0 2026-08-06] 20 하드코딩이 15장 전환에서 누락돼 완주 계측·commitment 게이트가
// 영구 미발화였다. 서버측 단일 진실(storyPageCount.ts)로 통일 — 프런트와는 sync 테스트가 묶는다.
const STORYBOOK_TOTAL_PAGES = STORYBOOK_PAGE_COUNT;

// Deno 클라이언트는 Database 제네릭이 없어 rpc 인자가 무타입 — 명시 시그니처로 감싼다.
// merge_story_pages = stories.pages 원자 병합 RPC(마이그레이션 20260731100000, FOR UPDATE 잠금).
const mergeStoryPages = (client: unknown, storyId: string, pages: DbPageRow[]) =>
  (client as { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message?: string } | null }> })
    .rpc("merge_story_pages", { p_story_id: storyId, p_pages: pages });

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
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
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

    // ── 비용 가드 [P0-1] — 검증 통과 직후, 유료 LLM 호출 **전**.
    //    본문 전체 생성 — 로스터에서 **건당 가장 비싼** LLM 호출.
    //    verify_jwt=false라 무인증 도달이 가능하고 건당 실과금이다(프로덕션 실측 확인).
    //    잘못된 요청은 위 zod에서 이미 걸러졌으므로 예산을 소모하지 않는다.
    const rlBlocked = await guardPaidCall(req, "llm-book", BOOK_LLM_LIMITS_DEFAULT, "BOOK_RL");
    if (rlBlocked) return rlBlocked;

    let {
      theme,
      character,
      finalTitle,
      allAnswers,
      factPack,
      storyBible,
      priorPages,
    } = parsedBody.data;
    const {
      bookLanguage,
      storyId,
      storyLevel: rawStoryLevel,
      childName,
      outline20,
      answers,
      language,
      pageRange,
    } = parsedBody.data;
    // [보안 P1-8] 연령 레벨은 서버가 확정한다 — 클라 값을 그대로 쓰면 "strong" 한 줄로
    // LLM 0콜 경로가 최대비용 경로로 바뀐다. 근거는 storyLevelPolicy.ts.
    const storyLevel = resolveStoryLevel(rawStoryLevel);
    console.log("childName present:", !!childName);

    // ── [ADR-0019 텍스트 페이월 C안] 유료 범위 서버 게이트 + 배달 ──────────────────
    // 무료 범위(end <= FREE_PREVIEW_PAGES)는 아래 블록을 통째로 건너뛰어 현행과 동일(절대룰 #6).
    // 그 외(범위 없음 = 전체 20장 포함, fail-closed)는 JWT + 소유권 + payment_status='paid'를
    // **LLM 호출 전에** 요구한다 — 미결제 선생성 경로는 존재하지 않는다(성공기준 ③).
    // 결제된 요청은 저작 재유도(0콜, 즉시)를 먼저 시도하고, 불가하면 아래 LLM 파이프라인으로
    // 떨어진다. 어느 쪽이든 결과를 service role RPC(merge_story_pages, 원자 병합)로
    // stories.pages에 기록한다 — 클라 쓰기 실패와 무관하게 결제된 책의 본문이 DB에 남는다(R4 종결).
    let paidStoryId: string | null = null;
    let paidAdmin: ReturnType<typeof createClient> | null = null;
    if (requiresTextPaidGate(pageRange)) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!supabaseUrl || !serviceKey || !anonKey) {
        console.error("[generate-story-pages] paid gate: env missing — fail closed");
        return errorResponse("payment gate unavailable", 402);
      }
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      if (userErr || !user) {
        console.warn("[generate-story-pages] paid gate: no valid session for paid text range");
        return errorResponse("authentication required for paid story text", 401);
      }
      paidAdmin = createClient(supabaseUrl, serviceKey);
      // 여기만 `"any"`다 — **일부러** 좁히지 않는다.
      // `"paid"`로 좁히면 미결제 책은 폴백에서 후보 자체가 사라져 404 "no in-progress story"가
      // 나가는데, 이 경로의 올바른 응답은 아래 171행의 **402 "payment required"**(페이월)다.
      // 즉 좁히는 순간 페이월이 404로 바뀐다. 결제 상태 판정은 이 함수가 아니라 171행이 한다.
      // (잘못된 책을 고를 잔여 위험은 남지만 — 클라가 항상 storyId를 실어 보내고,
      //  근본 해소는 storyId 필수화다. 감사 ②-3 우선순위 4위.)
      const owned = await resolveOwnedStoryId(paidAdmin, user.id, storyId, {
        fallbackPaymentStatus: "any",
      });
      if (!owned.ok) return errorResponse(owned.error, owned.httpStatus);
      const { data: storyData, error: storyErr } = await paidAdmin
        .from("stories")
        // [번역 2026-08-22] language를 안 읽으면 재유도가 언어를 모른다 — 미리보기는 영어인데
        //   결제 본문만 한국어로 나온다(컬럼 화이트리스트라 여기 안 적으면 조용히 undefined).
        .select("id, payment_status, theme, character_data, answers, variation_seed, language, pages, final_title, title, fact_pack, story_bible")
        .eq("id", owned.storyId)
        .maybeSingle();
      // Deno 클라이언트는 Database 제네릭이 없어 row가 무타입 — 명시 캐스트(읽기 전용 소비).
      const story = storyData as null | {
        id: string; payment_status: string | null; theme: string | null;
        character_data: unknown; answers: unknown; variation_seed: number | null;
        pages: unknown; final_title: string | null; title: string | null;
        fact_pack: unknown; story_bible: unknown;
      };
      if (storyErr || !story) {
        console.error("[generate-story-pages] paid gate: story lookup failed — fail closed", storyErr);
        return errorResponse("payment check failed", 402);
      }
      if (story.payment_status !== "paid") {
        // 소유·존재 여부를 드러내지 않는 402(generate-images 게이트와 같은 취지)
        console.warn(`[generate-story-pages] paid gate blocked (story ${owned.storyId} not paid)`);
        return errorResponse("payment required", 402);
      }
      paidStoryId = owned.storyId;

      // 배달 요청은 storyId만으로 완결돼야 한다 — Toss 복귀 새 탭엔 sessionStorage(생성 바디)가
      // 없다(설계검토 v1 위험 4의 꼬리). 본문 재료가 body에 없으면 row에서 백필한다.
      if (typeof theme !== "string" || !theme) theme = (story.theme as string) ?? undefined;
      if (character == null) character = story.character_data as unknown as typeof parsedBody.data.character;
      if (!finalTitle) finalTitle = (story.final_title as string) || (story.title as string) || undefined;
      if (allAnswers == null && Array.isArray(story.answers)) allAnswers = story.answers as unknown as typeof parsedBody.data.allAnswers;
      if (factPack == null && story.fact_pack != null) factPack = story.fact_pack as unknown as typeof parsedBody.data.factPack;
      if (storyBible == null && story.story_bible != null) storyBible = story.story_bible as typeof parsedBody.data.storyBible;
      if (!priorPages && Array.isArray(story.pages)) {
        priorPages = (story.pages as Array<{ pageNumber?: unknown; content?: unknown }>)
          .filter((p) => typeof p?.pageNumber === "number" && (p.pageNumber as number) <= FREE_PREVIEW_PAGES && typeof p?.content === "string" && (p.content as string).trim())
          .map((p) => ({ pageNumber: p.pageNumber as number, storyText: (p.content as string).slice(0, 2000) }));
      }

      // 저작 재유도(0콜) — 성공기준 ④(결제 직후 대기 0)의 주 경로.
      const effectiveRange = pageRange ?? { start: 1, end: STORYBOOK_TOTAL_PAGES };
      if (isCompanionChatEnabled() && storyLevel === "sprout") {
        const rederived = rederiveAuthoredPages(story, effectiveRange);
        if (rederived) {
          // 무결성 체크섬(설계검토 v2 위험 3-D): 재유도한 무료 구간이 DB의 무료 구간과 다르면
          // answers/seed가 요약 시점과 어긋난 것 — 조용히 다른 책을 배달하지 말고 LLM 폴백
          // (priorPages 문체 앵커로 fg와 연속)으로 내려간다.
          const rederivedFree = rederiveAuthoredPages(story, { start: 1, end: FREE_PREVIEW_PAGES });
          const check = freePagesMatch(story.pages, rederivedFree ?? []);
          if (!check.ok) {
            console.warn("[paywall] 재유도 체크섬 불일치 — LLM 폴백 (answers/variation_seed 드리프트 의심)");
            // [계측 AIQ-P0-002] 왜 두 경로를 나눠 세나 — 이 두 경로는 **품질이 다르다.**
            // 저작 경로는 결정론(분산 0)이고, LLM 폴백은 beatEnricher fail-open 시
            // "judge 3.3~4.0 복불복"이다(beatEnricher.ts:44). 편집장이 보고한
            // "책마다 수준이 다르다"의 유력 원인인데, 지금까지 console.warn으로만 남아
            // **얼마나 자주 일어나는지 아무도 몰랐다.** 이 카운터가 그 질문에 답한다.
            // [차원화 2026-08-04] 책 언어를 함께 싣는다 — **"영어 책은 몇 %가 덜 좋은
            // 방법으로 만들어지나"가 글로벌 진출 판단의 핵심 숫자**다(결정론 저작이
            // 한국어 전용이라 다른 언어는 여기로 떨어진다). 서버만이 책 언어를 안다.
            skipFunnel || bumpFunnel("book_llm_fallback_checksum", { bookLang: bookLanguage || language });
          } else {
            if (check.comparedCount === 0) {
              console.warn("[paywall] 체크섬 대조 기반 0장(백업 없는 세션) — 무대조 재유도 진행");
            }
            const { error: mergeErr } = await mergeStoryPages(paidAdmin, paidStoryId, rederived);
            if (mergeErr) {
              // 영속 실패는 응답을 막지 않는다 — 클라 dbCompleteStory가 여벌 경로. 로그로 남긴다.
              console.error("[paywall] 재유도 영속 실패(응답은 진행):", mergeErr.message ?? mergeErr);
            }
            console.log(`[paywall] 재유도 배달 ${rederived.length}p (range ${effectiveRange.start}-${effectiveRange.end}, checksum ${check.comparedCount}p, persisted ${!mergeErr})`);
            // [계측 AIQ-P0-002] 좋은 경로(결정론 저작)로 배달. 위 폴백 카운터와 짝이다.
            skipFunnel || bumpFunnel("book_authored", { bookLang: bookLanguage || language });
            // [계측 NSM] 본문 전체 범위를 배달했으면 "책이 완성됐다" — 결제만 세는 지표로는
            // "돈은 받았는데 책이 안 나온 건"이 안 보인다(CONTEXT §1 NSM 정의).
            if (effectiveRange.start <= 1 && effectiveRange.end >= STORYBOOK_TOTAL_PAGES) {
              skipFunnel || bumpFunnel("book_completed", { bookLang: bookLanguage || language });
            }
            return successResponse({
              storybook: {
                pages: rederived.map((r) => ({
                  pageNumber: r.pageNumber,
                  storyText: r.content,
                  ...(r.imagePrompt ? { sceneDescription: r.imagePrompt } : {}),
                  ...(r.sceneSpec ? { sceneSpec: r.sceneSpec } : {}),
                })),
              },
              rederived: true,
            });
          }
        } else {
          console.warn("[paywall] 재유도 불가(seed/answers 결손 또는 미저작) — LLM 폴백");
          // [계측 AIQ-P0-002] 폴백 사유를 체크섬 불일치와 **분리해서** 센다 —
          // 원인이 다르면 처방도 다르다(드리프트 vs 데이터 결손).
          skipFunnel || bumpFunnel("book_llm_fallback_nodata", { bookLang: bookLanguage || language });
        }
      }
    }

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

    // STORY_GEN_V2 flag (OFF=현 파이프라인 byte-동일, 유료라 안전 롤아웃)
    const storyGenV2 = isStoryGenV2Enabled();

    // ── beat 장면화 enricher (chat-summary에서 이관) — 렌더 직전, 범위 안에서만 ──
    // 진단(craft-experiment-results.md): 병목=Planner의 beat 산문-craft. gpt-5.5(low)로 요약 beat→장면 지시서.
    // 미리보기 async split: pageRange가 있으면 그 범위 beat만 enrich(포그라운드 2장은 빠르게, 백그라운드 18장은
    // 별도 콜). 범위 enrich를 full outline20에 range-clamp 병합 → 전체 쪽수로 sanity(coverage 오탐 방지).
    // fail-open: 실패/미달 시 원본 outline 유지(요약 beat). ⚠️ sprout 전용(절대룰 #5, SYSTEM이 4-6세 말투).
    let effectiveOutline20 = outline20 as PageOutline[] | undefined;
    if (
      isBeatEnrichEnabled() &&
      storyLevel === "sprout" &&
      !isCompanionChatEnabled() && // [북 연동 2026-07-08] 저작 아웃라인은 enrich 불필요 (beat=저작물)
      Array.isArray(effectiveOutline20) &&
      effectiveOutline20.length === STORYBOOK_TOTAL_PAGES
    ) {
      const enrichRange: EnrichRange | undefined = pageRange
        ? { start: pageRange.start, end: pageRange.end }
        : undefined;
      try {
        const { system, user } = buildBeatEnricherMessages(
          effectiveOutline20 as unknown as Array<{ page: number; beat?: string }>,
          (factPack as { mustInclude?: string[]; childElements?: string[] } | undefined) ?? {},
          enrichRange,
          priorPages as { pageNumber: number; storyText: string }[] | undefined, // seam 재탕 방지: 앞부분 문맥 주입
        );
        const enrichStart = Date.now();
        const er = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
          // 범위 크기에 비례한 타임아웃(enrichTimeoutForRange): 포그라운드 소범위=30s, 백그라운드 대범위=120s.
          // 근본원인 수정 — 고정 30s가 배포 gpt-5.5(~40-50s, 18장)에 걸려 fail-open → raw beat 회귀(judge 3.3~4.0).
          // page-gen 내부(async 백그라운드)라 프론트 압박 0. ⚠️ 대범위 시 총 wall-clock 260s → Supabase Pro(400s) 필요.
          timeoutMs: enrichTimeoutForRange(enrichRange),
          maxRetries: 0,
          body: JSON.stringify(buildEnricherRequestBody([
            { role: "system", content: system },
            { role: "user", content: user },
          ])),
        });
        console.log(`[timing] beat-enrich fetch ${Date.now() - enrichStart}ms (status ${er.status}, range ${enrichRange ? `${enrichRange.start}-${enrichRange.end}` : "full"})`);
        if (er.ok) {
          const ed = await er.json();
          const parsed = JSON.parse(ed.choices?.[0]?.message?.content ?? "{}");
          const pages = Array.isArray(parsed.pages) ? parsed.pages : (Array.isArray(parsed) ? parsed : []);
          // range-clamp 병합: 범위 밖 페이지(이미 출고된 첫2장 등)는 무시 → 불변 보장.
          const merged = mergeEnrichedBeats(
            effectiveOutline20 as unknown as Array<{ page: number; beat?: string }>,
            pages,
            enrichRange,
          );
          // sanity는 항상 full 20장 대상(coverage가 부분텍스트라 항상 실패하는 오탐 차단).
          const sanity = checkEnrichSanity(merged, (factPack as { mustInclude?: string[] } | undefined)?.mustInclude ?? []);
          if (sanity.ok) {
            effectiveOutline20 = merged as unknown as PageOutline[];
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

    // Build prompt context
    const promptContext: StorybookPromptContext = {
      character: character as MainCharacter,
      level: storyLevel as WriterLevel,
      theme: (theme as StoryTheme) || 'adventure',
      language: effectiveLanguage as BookLanguage,
      finalTitle: finalTitle || '나의 이야기',
      outline20: effectiveOutline20,
      factPack: factPack as FactPack | undefined,
      storyBible,
      storyGenV2,
      pageRange,
      priorPages: priorPages as { pageNumber: number; storyText: string }[] | undefined,
    };

    // Build system prompt using the module
    const systemPrompt = buildStorybookSystemPrompt(promptContext);

    // Get tool definition
    const toolDefinition = getStorybookToolDefinition(effectiveLanguage as BookLanguage, pageRange);

    const genStart = Date.now();
    const response = await fetchWithRetry(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
        },
        // 20p 생성은 보통 60s+ 걸린다. 시도당 60s면 매번 중간에 abort되고 maxRetries 기본값(2)으로
        // 3번 다 잘려 영영 성공 못 하고 ~180s 폭주 → 504. 단일 시도에 충분한 시간 + retry 폭주 제거.
        timeoutMs: 110_000,
        maxRetries: 0,
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: systemPrompt,
            },
            {
              role: "user",
              content: (pageRange
                ? `위 Outline20과 mustInclude의 방향·소재를 따라 p${pageRange.start}~p${pageRange.end} 페이지만 생성하세요(범위 밖 페이지는 절대 생성 금지 — 이미 확정됨). `
                : `위 Outline20과 mustInclude의 방향·소재를 따라 ${STORYBOOK_PAGE_COUNT}페이지 동화책을 생성하세요. `) +
                "storyText는 sprout/strong 규칙으로 재창작하고, 아이 답변 문장을 그대로 복사하지 마세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요.",
            },
          ],
          tools: [toolDefinition],
          tool_choice: { type: "function", function: { name: "create_storybook" } },
          temperature: 0.7,
        }),
      }
    );
    console.log(`[timing] 본생성 fetch ${Date.now() - genStart}ms (status ${response.status})`);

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
      // [OBS-P1-002] 응답 원문은 생성 산문이라 아이 이름이 섞일 수 있다 — 구조 정보만 남긴다.
      console.error(
        "No tool call in response:",
        JSON.stringify({
          finish_reason: data.choices?.[0]?.finish_reason ?? null,
          has_content: !!data.choices?.[0]?.message?.content,
          content_length: data.choices?.[0]?.message?.content?.length ?? 0,
          choices: Array.isArray(data.choices) ? data.choices.length : 0,
        }),
      );
      throw new Error("No tool call in response");
    }

    const result = JSON.parse(toolCall.function.arguments);

    // 미리보기 async split 최종 방어: LLM이 tool schema를 어기고 범위 밖(첫2장) 페이지를 반환해도
    // 여기서 버린다 → 하류(검증·repair·write-back·출고) 전체가 range 페이지만 본다. 첫2장 불변.
    if (pageRange && Array.isArray(result.pages)) {
      const before = result.pages.length;
      result.pages = clampPagesToRange(result.pages as Array<{ pageNumber: number }>, pageRange);
      if (result.pages.length !== before) {
        console.warn(`[pageRange] clamped ${before}→${result.pages.length} (범위 밖 페이지 폐기, range ${pageRange.start}-${pageRange.end})`);
      }
    }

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
    // [보안 7단계 P1-13] 본문은 아이가 만든 창작물이다 — 제3자 로그에 남길 이유가 없다.
    console.log("First page length:", result.pages?.[0]?.storyText?.length ?? 0, "chars");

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

    // Pillar ②-repair — batch quality repair: rewrite only failing/flagged pages, merge if improved.
    if (validationReport && Array.isArray(result.pages)) {
      const normPages = result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
        pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
        storyText: p.storyText ?? "",
      }));

      // effectiveAnswers = allAnswers ?? answers ?? [] — the normalized child Q&A list.
      // childName strip: 아이 호칭이 book-gen LLM에 유령 2번째 캐릭터로 누수되지 않도록 제거.
      const childAnswers: string[] = Array.isArray(effectiveAnswers)
        ? effectiveAnswers.map((a: { answer?: string }) => {
            const t = String(a?.answer ?? "");
            return childName ? stripCompanionAddress(t, childName) : t;
          })
        : [];
      const regDevs = findRegisterDeviations(normPages);
      const copyFlags = findCopyPastePages(normPages, childAnswers);
      const extraPageNumbers = [...new Set([...regDevs.map((d) => d.pageNumber), ...copyFlags.map((c) => c.pageNumber)])];
      const extraIssues: string[] = [];
      if (regDevs.length) extraIssues.push("어미 통일 필요(다른 페이지와 같은 존댓말/반말로)");
      if (copyFlags.length) extraIssues.push("아이 답변을 그대로 복붙하지 말고 그림책 산문으로 재창작");

      // Commitment registry (Chekhov's gun): child entities must be introduced + conflict must pay off.
      // 미리보기 async split(design-reviewer ②): commitment의 slice(len*2/3)="마지막 1/3"이 올바르려면
      // pageNumber 1..N 오름차순 전체 책이어야 한다. 배치엔 priorPages(확정 원고)를 합쳐 전체 쪽수로 검사.
      // 합본이 1..20 연속이 아니면(priorPages 유실 등) 인덱스 신뢰불가 → commitment skip(fail-safe).
      // repair 타겟은 이번 배치(range) 페이지만 — 첫2장은 이미 출고된 불변 원고라 절대 건드리지 않는다.
      const priorPagesNorm = Array.isArray(priorPages)
        ? priorPages.map((p: { pageNumber: number; storyText: string }) => ({ pageNumber: p.pageNumber, storyText: p.storyText ?? "" }))
        : [];
      const gatePages = pageRange ? combinePagesForGate(normPages, priorPagesNorm) : normPages;
      const commitmentReady = pageRange ? isContiguousFullBook(gatePages, STORYBOOK_TOTAL_PAGES) : true;
      if (pageRange && !commitmentReady) {
        console.warn(`[commitment] skipped — 합본이 1..${STORYBOOK_TOTAL_PAGES} 연속 아님(prior ${priorPagesNorm.length}장 + batch ${normPages.length}장)`);
      }
      const batchPageSet = new Set(normPages.map((p: { pageNumber: number }) => p.pageNumber));
      if (commitmentReady) {
        const commit = checkCommitments(gatePages, factPack as { mustInclude?: string[]; keyLocations?: string[]; keyCharacters?: Array<{ name?: string }>; conflictSeed?: string } | undefined);
        if (commit.missingEntities.length) {
          extraIssues.push(`다음 요소를 이야기에 자연스럽게 녹여 넣으세요(빠져 있음): ${commit.missingEntities.join(", ")}`);
        }
        if (commit.conflictSeed && !commit.conflictResolved) {
          extraIssues.push(`갈등 '${commit.conflictSeed}'이 절정·해결 부분에서 분명히 해소되어야 합니다`);
        }
        // If a commitment fails, force the climax/resolution region (last third) into the batch —
        // 단 이번 배치에 속한 페이지만(첫2장·범위 밖은 이 콜에서 재작성 불가).
        if (commit.missingEntities.length || (commit.conflictSeed && !commit.conflictResolved)) {
          const lateStart = Math.floor(gatePages.length * 2 / 3);
          for (const p of gatePages.slice(lateStart)) {
            if (batchPageSet.has(p.pageNumber) && !extraPageNumbers.includes(p.pageNumber)) extraPageNumbers.push(p.pageNumber);
          }
        }
      }

      // STORY_GEN_V2 — 구조검증(인과·테마드리프트·과반복·문체·pageRole)을 repair 게이트에 합류.
      // roleByPage/v2Ctx/withRole은 merge-credit에서도 재사용하므로 바깥 스코프에 선언.
      // flag OFF면 v2Ctx=null → 이 블록·merge-credit 모두 no-op = 현 파이프라인 동일.
      const roleByPage = new Map<number, PageRole | undefined>();
      let v2Ctx: { childElements: string[]; theme: string; level: "sprout" | "strong" } | null = null;
      const withRole = (arr: Array<{ pageNumber: number; storyText: string }>) =>
        arr.map((p) => ({ pageNumber: p.pageNumber, storyText: p.storyText, pageRole: roleByPage.get(p.pageNumber) }));
      if (storyGenV2) {
        if (Array.isArray(effectiveOutline20)) {
          for (const o of effectiveOutline20 as PageOutline[]) {
            if (typeof o.page === "number") roleByPage.set(o.page, o.pageRole);
          }
        }
        const v2ChildElements = (factPack as FactPack | undefined)?.childElements ?? [];
        if (v2ChildElements.length === 0) {
          console.warn("[v2] childElements 비어있음 — 활용률/과반복 검증 스킵됨 (chat-summary-titles 취합 확인 필요)");
        }
        v2Ctx = { childElements: v2ChildElements, theme: String(theme ?? "adventure"), level: storyLevel === "strong" ? "strong" : "sprout" };
        const v2Issues = validatePagesV2(withRole(normPages), v2Ctx);
        for (const iss of v2Issues) {
          extraIssues.push(iss.message);
          for (const pn of iss.pages) if (!extraPageNumbers.includes(pn)) extraPageNumbers.push(pn);
        }
        if (v2Issues.length) console.log("[v2] structure issues:", v2Issues.map((i) => i.check));
      }

      const targets = selectRepairTargets(validationReport, 60, extraPageNumbers, extraIssues);

      if (targets.length > 0) {
        console.log(`[repair] targeting ${targets.length} pages:`, targets.map((t) => t.pageNumber));
        try {
          // 🔴 구 20장 잔재였다(15~17 = 그 시절 절정 밴드). 현행 15장에서는 p15 = **작별**이라
          //    repair 프롬프트가 마무리 쪽에 «짧고 강렬하게, 6문장 이내»를 지시하고 진짜 절정(p11)은
          //    한 번도 안 잡혔다. 밴드는 아크 앵커에서 가져온다(storyStructure가 단일 소스).
          const [climaxLo, climaxHi] = climaxRange(storyLevel === "strong" ? "strong" : "sprout");
          const climaxTargets = targets.filter((t) => t.pageNumber >= climaxLo && t.pageNumber <= climaxHi);
          const repairSystem =
            `당신은 한국 그림책 편집자입니다. 아래 페이지들만 각 "문제"를 해결하도록 다시 써주세요. ` +
            `다른 페이지·캐릭터·줄거리·연속성은 그대로 두고, 해당 페이지의 storyText만 ${storyLevel} 규칙에 맞춰 명작 수준으로 고쳐주세요. ` +
            `아이 답변을 그대로 복사하지 말고, 의성어/감각/대사/페이지 끝 hook을 자연스럽게 살리세요.\n` +
            `중요 규칙:\n` +
            `- 추상 감정 서술 금지: "희망이 가득했어요/기쁨이 넘쳤어요/평온함이 가득" 같은 표현 대신 행동·신체·감각으로 (예: "발끝이 한 발 앞으로 나아갔어요").\n` +
            `- 인과는 다양한 연결어로: '그래서'를 문장마다 반복하지 말고 때문에/덕분에/그러자/~어서/~는 바람에를 섞어라. 페이지 첫머리를 '그래서'로 도배하지 마라.\n` +
            (storyLevel === "strong"
              ? `- 깊은 장면(상승·시련)은 빈약하지 않게 최소 4문장 이상, 풍부하게.\n`
              : "") +
            (climaxTargets.length > 0
              ? `- 절정 페이지(${climaxTargets.map((t) => t.pageNumber).join(", ")})는 짧고 강렬하게(6문장 이내). 감정을 말로 설명하지 말고 행동·이미지로 — 그림이 끌게.\n`
              : "") +
            `JSON만 출력: {"pages":[{"pageNumber":N,"storyText":"..."}]}`;
          const repairUser = buildRepairInstructions(targets);

          const repairStart = Date.now();
          const repairResp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_API_KEY}` },
            timeoutMs: 30_000,
            maxRetries: 0, // best-effort: 실패/지연 시 원본 출고. ⚠️ 대범위 enrich(120s)+gen(110s)+repair(30s)=260s — Supabase Pro(400s) 필요(Free 150s 초과). enrichTimeoutForRange 참조.
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [
                { role: "system", content: repairSystem },
                { role: "user", content: repairUser },
              ],
              response_format: { type: "json_object" },
              temperature: 0.7,
            }),
          });
          console.log(`[timing] repair fetch ${Date.now() - repairStart}ms (status ${repairResp.status})`);

          if (repairResp.ok) {
            const repairData = await repairResp.json();
            const parsed = JSON.parse(repairData.choices?.[0]?.message?.content ?? "{}");
            const rewritten: Array<{ pageNumber: number; storyText: string }> = Array.isArray(parsed.pages)
              ? parsed.pages.filter((p: { pageNumber?: number; storyText?: string }) =>
                  typeof p?.pageNumber === "number" && typeof p?.storyText === "string")
              : [];

            if (rewritten.length > 0) {
              const reReport = validatePages(rewritten, storyLevel as WriterLevel);
              // STORY_GEN_V2 merge-credit: v2 이슈(인과·테마·문체)를 점수에 반영.
              // 기존 5-검증 점수엔 인과가 없어 인과 개선 repair가 버려지던 구멍을 메운다.
              const V2_MERGE_PENALTY = 25;
              const origV2 = v2Ctx ? v2IssueCountByPage(withRole(targets), v2Ctx) : new Map<number, number>();
              const repV2 = v2Ctx ? v2IssueCountByPage(withRole(rewritten), v2Ctx) : new Map<number, number>();
              /**
               * [F8] **계약** 위반도 merge 점수에 반영한다.
               *
               * qualityScore는 quote/의성어/감각어/hook/추상감정 5개 **프록시**만 잰다. 그래서
               * 어미 통일(registerChecker)·아이 답변 복붙(copyPasteChecker) 같은 **계약**
               * (존재 자체가 약속인 항목)을 고친 repair라도, 그 과정에서 의성어가 하나 줄면
               * 점수가 내려가 **원본(어미 깨진/복붙된 페이지)이 그대로 출고**됐다.
               * 프록시가 계약을 상쇄하는 구조적 허점 — 위 V2_MERGE_PENALTY가 같은 이유로
               * 먼저 도입됐고, 이건 그 확장이다.
               *
               * 가중치를 V2보다 높게 잡는 이유: "아이 답변을 그대로 복붙하지 않는다"는
               * 품질 힌트가 아니라 **고객에게 한 약속**이라 프록시 몇 점과 바꿀 수 없다.
               *
               * ⚠️ 어미 통일은 **책 전체 속성**(다수 어미와의 편차)이라 부분집합에 돌리면 답이 달라진다.
               *    그래서 양쪽 다 전체 배치 기준으로 재고, repaired 쪽은 대상 페이지만 교체한
               *    가상 전체본으로 계산한다.
               * ⚠️ commitmentRegistry는 책 단위 판정(missingEntities·conflictSeed)이라 페이지에
               *    귀속시킬 수 없어 여기 넣지 않았다 — 그쪽 레버는 "절정 구간을 배치에 강제 포함"이다.
               */
              const CONTRACT_MERGE_PENALTY = 30;
              const contractIssuesByPage = (
                pages: Array<{ pageNumber: number; storyText: string }>,
              ): Map<number, number> => {
                const m = new Map<number, number>();
                const bump = (n: number) => m.set(n, (m.get(n) ?? 0) + 1);
                for (const d of findRegisterDeviations(pages)) bump(d.pageNumber);
                for (const c of findCopyPastePages(pages, childAnswers)) bump(c.pageNumber);
                return m;
              };
              const rewrittenByNum = new Map(rewritten.map((r) => [r.pageNumber, r.storyText]));
              const origContract = contractIssuesByPage(normPages);
              const repContract = contractIssuesByPage(
                normPages.map((p: { pageNumber: number; storyText: string }) => ({
                  pageNumber: p.pageNumber,
                  storyText: rewrittenByNum.get(p.pageNumber) ?? p.storyText,
                })),
              );

              const originalsForMerge = targets.map((t) => ({
                pageNumber: t.pageNumber,
                storyText: t.storyText,
                score: (validationReport!.pages.find((p) => p.pageNumber === t.pageNumber)?.qualityScore ?? 0)
                  - V2_MERGE_PENALTY * (origV2.get(t.pageNumber) ?? 0)
                  - CONTRACT_MERGE_PENALTY * (origContract.get(t.pageNumber) ?? 0),
              }));
              const repairedForMerge = rewritten.map((r) => ({
                pageNumber: r.pageNumber,
                storyText: r.storyText,
                score: (reReport.pages.find((p) => p.pageNumber === r.pageNumber)?.qualityScore ?? 0)
                  - V2_MERGE_PENALTY * (repV2.get(r.pageNumber) ?? 0)
                  - CONTRACT_MERGE_PENALTY * (repContract.get(r.pageNumber) ?? 0),
              }));
              const { pages: mergedTargets, replaced } = mergeByScore(originalsForMerge, repairedForMerge);

              for (const m of mergedTargets) {
                // 첫2장 불변 최종 방어: 이번 배치(range) 페이지만 write-back. batchPageSet 밖은 무시.
                if (!batchPageSet.has(m.pageNumber)) continue;
                const idx = result.pages.findIndex((p: { pageNumber?: number }, i: number) =>
                  (typeof p.pageNumber === "number" ? p.pageNumber : i + 1) === m.pageNumber);
                if (idx >= 0) result.pages[idx].storyText = m.storyText;
              }
              console.log(`[repair] replaced ${replaced.length} pages:`, replaced);

              validationReport = validatePages(
                result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
                  pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
                  storyText: p.storyText ?? "",
                })),
                storyLevel as WriterLevel,
              );
              console.log(`[repair] post-repair avg: ${validationReport.averageScore.toFixed(1)}, passed: ${validationReport.passedPages}/${validationReport.totalPages}`);
            }
          } else {
            console.warn(`[repair] LLM call failed (${repairResp.status}); shipping original pages.`);
          }
        } catch (e) {
          console.warn("[repair] error; shipping original pages:", e instanceof Error ? e.message : String(e));
        }
      }
    }

    // [ADR-0019] 결제된 요청(LLM 폴백 경로)의 결과도 서버가 직접 영속한다 — 원자 병합 RPC.
    // 클라 dbCompleteStory 실패·탭 이탈과 무관하게 결제된 책의 본문이 DB에 남는다(R4 종결).
    if (paidStoryId && paidAdmin && Array.isArray(result.pages) && result.pages.length > 0) {
      const toPersist: DbPageRow[] = result.pages.map(
        (p: { pageNumber?: number; storyText?: string; sceneDescription?: string }, idx: number) => ({
          pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
          content: p.storyText ?? "",
          imagePrompt: p.sceneDescription ?? null,
          imageUrl: null,
        }),
      );
      const { error: mergeErr } = await mergeStoryPages(paidAdmin, paidStoryId, toPersist);
      if (mergeErr) console.error("[paywall] LLM 배달 영속 실패(응답은 진행):", mergeErr.message ?? mergeErr);
      else console.log(`[paywall] LLM 배달 영속 ${toPersist.length}p (story ${paidStoryId})`);
    }

    // Legacy compatibility: wrap in storybook object if needed
    // [보안 2026-07-28 M-1] validationReport는 응답에서 제외한다. 내부 품질 루브릭(페이지별
    // 점수·감점 사유 문자열·금칙 추상어 탐지 결과)이 그대로 나가 응답 diff만으로 감점 가중치까지
    // 역산 가능했다. 프런트 소비부는 0건이었다. 내부 repair 타겟팅은 계속 validationReport를 쓴다.
    const responseData = result.coverMetadata ? result : { storybook: result };

    return successResponse(responseData);
  } catch (error) {
    console.error("Error in generate-story-pages function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate story pages",
      500,
    );
  }
});
