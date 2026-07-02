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
import { isStoryGenV2Enabled } from "../_shared/featureFlags.ts";
import {
  generateStoryPagesBodySchema,
  jsonBadRequest,
  responseFromZodError,
} from "../_shared/validateRequestBody.ts";
import { validatePages } from "../_shared/pipeline/pageWriter.ts";
import { selectRepairTargets, buildRepairInstructions, mergeByScore } from "../_shared/pipeline/pageRepair.ts";
import { findRegisterDeviations } from "../_shared/pipeline/postProcessors/registerChecker.ts";
import { findCopyPastePages } from "../_shared/pipeline/postProcessors/copyPasteChecker.ts";
import { checkCommitments } from "../_shared/pipeline/commitmentRegistry.ts";
import { validatePagesV2, v2IssueCountByPage } from "../_shared/pipeline/postProcessors/v2Validators.ts";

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

    // STORY_GEN_V2 flag (OFF=현 파이프라인 byte-동일, 유료라 안전 롤아웃)
    const storyGenV2 = isStoryGenV2Enabled();

    // Build prompt context
    const promptContext: StorybookPromptContext = {
      character: character as MainCharacter,
      level: storyLevel as WriterLevel,
      theme: (theme as StoryTheme) || 'adventure',
      language: effectiveLanguage as BookLanguage,
      finalTitle: finalTitle || '나의 이야기',
      outline20: outline20 as PageOutline[] | undefined,
      factPack: factPack as FactPack | undefined,
      storyBible,
      storyGenV2,
    };

    // Build system prompt using the module
    const systemPrompt = buildStorybookSystemPrompt(promptContext);

    // Get tool definition
    const toolDefinition = getStorybookToolDefinition(effectiveLanguage as BookLanguage);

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
              content: "위 Outline20과 mustInclude의 방향·소재를 따라 20페이지 동화책을 생성하세요. storyText는 sprout/strong 규칙으로 재창작하고, 아이 답변 문장을 그대로 복사하지 마세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요.",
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

    // Pillar ②-repair — batch quality repair: rewrite only failing/flagged pages, merge if improved.
    if (validationReport && Array.isArray(result.pages)) {
      const normPages = result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
        pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
        storyText: p.storyText ?? "",
      }));

      // effectiveAnswers = allAnswers ?? answers ?? [] — the normalized child Q&A list.
      const childAnswers: string[] = Array.isArray(effectiveAnswers)
        ? effectiveAnswers.map((a: { answer?: string }) => String(a?.answer ?? ""))
        : [];
      const regDevs = findRegisterDeviations(normPages);
      const copyFlags = findCopyPastePages(normPages, childAnswers);
      const extraPageNumbers = [...new Set([...regDevs.map((d) => d.pageNumber), ...copyFlags.map((c) => c.pageNumber)])];
      const extraIssues: string[] = [];
      if (regDevs.length) extraIssues.push("어미 통일 필요(다른 페이지와 같은 존댓말/반말로)");
      if (copyFlags.length) extraIssues.push("아이 답변을 그대로 복붙하지 말고 그림책 산문으로 재창작");

      // Commitment registry (Chekhov's gun): child entities must be introduced + conflict must pay off.
      const commit = checkCommitments(normPages, factPack as { mustInclude?: string[]; keyLocations?: string[]; keyCharacters?: Array<{ name?: string }>; conflictSeed?: string } | undefined);
      if (commit.missingEntities.length) {
        extraIssues.push(`다음 요소를 이야기에 자연스럽게 녹여 넣으세요(빠져 있음): ${commit.missingEntities.join(", ")}`);
      }
      if (commit.conflictSeed && !commit.conflictResolved) {
        extraIssues.push(`갈등 '${commit.conflictSeed}'이 절정·해결 부분에서 분명히 해소되어야 합니다`);
      }
      // If a commitment fails, force the climax/resolution region (last third) into the batch.
      if (commit.missingEntities.length || (commit.conflictSeed && !commit.conflictResolved)) {
        const lateStart = Math.floor(normPages.length * 2 / 3);
        for (const p of normPages.slice(lateStart)) {
          if (!extraPageNumbers.includes(p.pageNumber)) extraPageNumbers.push(p.pageNumber);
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
        if (Array.isArray(outline20)) {
          for (const o of outline20 as PageOutline[]) {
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
          const climaxTargets = targets.filter((t) => t.pageNumber >= 15 && t.pageNumber <= 17);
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
            maxRetries: 0, // best-effort: 실패/지연 시 원본 출고. 본생성 110s + repair 30s < 150s 한도 안에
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
              const originalsForMerge = targets.map((t) => ({
                pageNumber: t.pageNumber,
                storyText: t.storyText,
                score: (validationReport!.pages.find((p) => p.pageNumber === t.pageNumber)?.qualityScore ?? 0)
                  - V2_MERGE_PENALTY * (origV2.get(t.pageNumber) ?? 0),
              }));
              const repairedForMerge = rewritten.map((r) => ({
                pageNumber: r.pageNumber,
                storyText: r.storyText,
                score: (reReport.pages.find((p) => p.pageNumber === r.pageNumber)?.qualityScore ?? 0)
                  - V2_MERGE_PENALTY * (repV2.get(r.pageNumber) ?? 0),
              }));
              const { pages: mergedTargets, replaced } = mergeByScore(originalsForMerge, repairedForMerge);

              for (const m of mergedTargets) {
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
