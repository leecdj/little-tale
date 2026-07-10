/**
 * measure_scene_drift.ts — M-A (텍스트층) 측정: 이미지 프롬프트(sceneDescription)의
 *   배경/감정 태그가 책의 결정론 설정에서 드리프트하는지 실측.
 * spec: docs/superpowers/specs/2026-07-10-image-quality-baseline-and-quickwin-design.md
 *
 * gen_book_preview.ts와 동일 조립(gpt-4o·동일 프롬프트·STORY_GEN_V2 ON)이되,
 *   출력만 다르다: 의도 설정(keyLocations/keyCharacters) + 페이지별 sceneDescription 전문 + 토큰 사용량.
 *
 * 사용: node scripts/measure_scene_drift.ts [theme=family] [seed=0] [A|B] [out=scratch]
 *   OPENAI_API_KEY 필요(.env 자동 로드).
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import {
  buildStorybookSystemPrompt, getStorybookToolDefinition, buildStoryBible,
  type StorybookPromptContext,
} from "../supabase/functions/_shared/prompts/index.ts";
import type { MainCharacter, WriterLevel, StoryTheme, BookLanguage, FactPack } from "../supabase/functions/_shared/types.ts";

// ── .env 로드 ──
if (!process.env.OPENAI_API_KEY && existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^OPENAI_API_KEY=["']?([^"'\n]+)["']?/);
    if (m) process.env.OPENAI_API_KEY = m[1];
  }
}

const [theme = "family", seedArg = "0", pickArg = "A", outArg = "scratch"] =
  process.argv.slice(2).filter((a) => !a.startsWith("--"));
const seed = Number(seedArg);
const pick: 0 | 1 = pickArg.toUpperCase() === "B" ? 1 : 0;
const heroName = "별이", childName = "민준";

// ── 완주 시뮬레이션 → 결정론 산출물 ──
const answers: QaPair[] = [];
for (let q = 1; q <= 10; q++) {
  const state = deriveGameStateV2(answers, theme, seed);
  const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
  const c = t.choices[q === 3 ? pick : 0];
  answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
}
const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });

// ── generate-story-pages와 동일 조립 ──
const character: MainCharacter = {
  id: "preview", name: heroName,
  personality: "용감하고 호기심 많은",
  characterType: "fantasy",
  description: `${heroName} — 미리보기용 커스텀 캐릭터`,
} as unknown as MainCharacter;
const level: WriterLevel = "sprout";
const storyBible = buildStoryBible(character, level, theme as StoryTheme);
const finalTitle = book.titleSuggestions[0];
const factPack = book.factPack as unknown as FactPack;

const promptContext: StorybookPromptContext = {
  character, level,
  theme: theme as StoryTheme,
  language: "ko" as BookLanguage,
  finalTitle,
  outline20: book.outline20 as StorybookPromptContext["outline20"],
  factPack,
  storyBible,
  storyGenV2: true,
} as StorybookPromptContext;

const systemPrompt = buildStorybookSystemPrompt(promptContext);
const toolDefinition = getStorybookToolDefinition("ko" as BookLanguage, undefined);

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const t0 = Date.now();
const res = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
  body: JSON.stringify({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: "위 Outline20과 mustInclude의 방향·소재를 따라 20페이지 동화책을 생성하세요. storyText는 sprout/strong 규칙으로 재창작하고, 아이 답변 문장을 그대로 복사하지 마세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요." },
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
if (!call) { console.error("No tool call"); process.exit(1); }
const result = JSON.parse(call.function.arguments) as {
  pages: Array<{ pageNumber: number; storyText: string; sceneDescription?: string }>;
};
const u = data.usage ?? {};
const cost = ((u.prompt_tokens ?? 0) * 2.5 + (u.completion_tokens ?? 0) * 10) / 1_000_000;
console.log(`[timing] ${Date.now() - t0}ms · pages=${result.pages?.length}`);
console.log(`[usage] prompt=${u.prompt_tokens} completion=${u.completion_tokens} → 실측비용 ≈ $${cost.toFixed(4)}`);

// ── 의도 설정(결정론) ──
const kc = (factPack.keyCharacters ?? []) as Array<{ name: string; role: string; trait?: string; appearance?: unknown }>;
const beats = book.outline20 as Array<{ page: number; beat: string; emotion?: string }>;

// ── 덤프 ──
const L: string[] = [];
L.push(`# M-A 드리프트 측정 — ${theme} seed${seed} ${pickArg.toUpperCase()} · 《${finalTitle}》`);
L.push("");
L.push(`## 의도 설정 (결정론 factPack)`);
L.push(`- **keyLocations (배경 진실)**: ${JSON.stringify(factPack.keyLocations)}`);
L.push(`- **protagonistGoal**: ${(factPack as { protagonistGoal?: string }).protagonistGoal ?? ""}`);
L.push(`- **keyCharacters**: ${kc.map((c) => `${c.name}(${c.role})`).join(", ")}`);
L.push(`- **outline emotions**: ${beats.map((b) => b.emotion).join(", ")}`);
L.push(`- [usage] prompt=${u.prompt_tokens} completion=${u.completion_tokens} · 실측비용 ≈ $${cost.toFixed(4)}`);
L.push("");
L.push(`## 페이지별 sceneDescription (이미지 프롬프트 전문)`);
for (const p of result.pages) {
  const b = beats.find((x) => x.page === p.pageNumber);
  L.push("");
  L.push(`### p${p.pageNumber} · beat: ${b?.beat ?? ""} · outline-emotion: ${b?.emotion ?? ""}`);
  L.push("```");
  L.push((p.sceneDescription ?? "(없음)").trim());
  L.push("```");
}
const outPath = outArg === "scratch"
  ? `/private/tmp/claude-501/-Users-jueunlee/6581b622-b464-4c16-9755-7a7013ce07ba/scratchpad/ma-scene-drift-${theme}-s${seed}${pickArg.toUpperCase()}.md`
  : `docs/content/book-previews/ma-scene-drift-${theme}-s${seed}${pickArg.toUpperCase()}.md`;
writeFileSync(outPath, L.join("\n"));
console.log(`${outPath} written`);
