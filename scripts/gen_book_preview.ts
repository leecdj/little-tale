/**
 * gen_book_preview.ts — 결정론 아웃라인 → 실제 20p 산문 로컬 생성 (편집장 읽기 검수용).
 * [북 연동 2026-07-08] 배포 없이 generate-story-pages와 동일한 프롬프트·모델·검증으로 책을 뽑는다.
 *   프로덕션과의 유일한 차이: HTTP/zod 레이어 생략, repair 콜 생략(리포트만 — 검수는 원본 산문으로).
 *
 * 사용:
 *   OPENAI_API_KEY 필요 — .env의 OPENAI_API_KEY 또는 셸 env.
 *   node scripts/gen_book_preview.ts <theme> <seed 0-3> <A|B> [heroName=별이] [childName=민준]
 *   node scripts/gen_book_preview.ts magic 0 A --dry   # 프롬프트만 확인(콜 없음)
 * 출력: docs/content/book-previews/preview-{theme}-s{seed}{A|B}.md (gitignore — 검수는 Artifact 공유)
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import {
  buildStorybookSystemPrompt, getStorybookToolDefinition, buildStoryBible,
  type StorybookPromptContext,
} from "../supabase/functions/_shared/prompts/index.ts";
import { validatePages } from "../supabase/functions/_shared/pipeline/pageWriter.ts";
import type { MainCharacter, WriterLevel, StoryTheme, BookLanguage, FactPack } from "../supabase/functions/_shared/types.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";

// ── .env 로드 (없으면 셸 env) ──
if (!process.env.OPENAI_API_KEY && existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^OPENAI_API_KEY=["']?([^"'\n]+)["']?/);
    if (m) process.env.OPENAI_API_KEY = m[1];
  }
}

const [theme = "magic", seedArg = "0", pickArg = "A", heroName = "별이", childName = "민준"] =
  process.argv.slice(2).filter((a) => !a.startsWith("--"));
const seed = Number(seedArg);
const pick: 0 | 1 = pickArg.toUpperCase() === "B" ? 1 : 0;
const dry = process.argv.includes("--dry");

// ── 완주 시뮬레이션 (테스트와 동일) → 결정론 산출물 ──
const answers: QaPair[] = [];
for (let q = 1; q <= 10; q++) {
  const state = deriveGameStateV2(answers, theme, seed);
  const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
  const c = t.choices[q === 3 ? pick : 0];
  answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
}
const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });

// ── generate-story-pages와 동일한 프롬프트 조립 (index.ts :180-235 미러) ──
const character: MainCharacter = {
  id: "preview", name: heroName,
  personality: "용감하고 호기심 많은",
  characterType: "fantasy",
  description: `${heroName} — 미리보기용 커스텀 캐릭터`,
} as unknown as MainCharacter;
const level: WriterLevel = "sprout";
const storyBible = buildStoryBible(character, level, theme as StoryTheme);
const finalTitle = book.titleSuggestions[0];

const promptContext: StorybookPromptContext = {
  character, level,
  theme: theme as StoryTheme,
  language: "ko" as BookLanguage,
  finalTitle,
  outline20: book.outline20 as StorybookPromptContext["outline20"],
  factPack: book.factPack as unknown as FactPack,
  storyBible,
  storyGenV2: true, // prod 플래그 ON 기준 (BACKLOG: STORY_GEN_V2 ON 라이브)
} as StorybookPromptContext;

const systemPrompt = buildStorybookSystemPrompt(promptContext);
const toolDefinition = getStorybookToolDefinition("ko" as BookLanguage, undefined);

if (dry) {
  console.log(`[dry] system prompt: ${systemPrompt.length} chars`);
  console.log(systemPrompt.slice(0, 3000));
  process.exit(0);
}

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY 없음 — .env에 추가하거나 셸 env로 전달하세요.");
  process.exit(1);
}

// ── 본생성 콜 (edge와 동일: gpt-4o, temp 0.7, tool 강제) ──
const t0 = Date.now();
const res = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
  body: JSON.stringify({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: `위 Outline20과 mustInclude의 방향·소재를 따라 ${STORYBOOK_PAGE_COUNT}페이지 동화책을 생성하세요. storyText는 sprout/strong 규칙으로 재창작하고, 아이 답변 문장을 그대로 복사하지 마세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요.` },
    ],
    tools: [toolDefinition],
    tool_choice: { type: "function", function: { name: "create_storybook" } },
    temperature: 0.7,
  }),
  signal: AbortSignal.timeout(110_000),
});
if (!res.ok) { console.error("OpenAI error", res.status, await res.text()); process.exit(1); }
const data = await res.json();
const call = data.choices?.[0]?.message?.tool_calls?.[0];
if (!call) { console.error("No tool call in response"); process.exit(1); }
const result = JSON.parse(call.function.arguments) as { pages: Array<{ pageNumber: number; storyText: string; sceneDescription?: string }> };
console.log(`[timing] 본생성 ${Date.now() - t0}ms, pages=${result.pages?.length}`);

// ── 검증 리포트 (repair는 생략 — 원본 산문으로 검수) ──
const report = validatePages(result.pages, level);

// ── 검수용 마크다운 ──
const L: string[] = [];
L.push(`# 책 미리보기 — ${theme} 시드${seed} ${pickArg.toUpperCase()} · 《${finalTitle}》`);
L.push("");
L.push(`> 실제 파이프라인(gpt-4o·동일 프롬프트·STORY_GEN_V2 ON)으로 생성한 ${STORYBOOK_PAGE_COUNT}페이지 산문. repair 미적용 원본.`);
L.push(`> 요약(팝업): ${book.summary_ko}`);
L.push(`> 검증: 평균 ${report.averageScore.toFixed(0)}점 · 60점 미만 ${result.pages.length - report.passedPages}페이지${report.globalIssues.length ? " · " + report.globalIssues.join(" / ") : ""}`);
L.push("");
const beats = book.outline20 as Array<{ page: number; beat: string }>;
for (const p of result.pages) {
  const v = report.validations?.[p.pageNumber - 1];
  L.push(`## p${p.pageNumber}${v ? ` (${v.qualityScore}점)` : ""}`);
  L.push("");
  L.push(p.storyText.trim());
  L.push("");
  L.push(`> 비트: ${beats.find((b) => b.page === p.pageNumber)?.beat ?? ""}`);
  L.push("");
}
mkdirSync("docs/content/book-previews", { recursive: true });
const out = `docs/content/book-previews/preview-${theme}-s${seed}${pickArg.toUpperCase()}.md`;
writeFileSync(out, L.join("\n"));
console.log(`${out} written`);
