/**
 * measure_render_baseline.ts — M-B (이미지층) 측정.
 *   진짜 useBible=true(실 3D/애니/크레용 스타일, populated visualAnchor) 경로로 초상+20p 렌더 →
 *   5축(화풍·흰edge·글자·조연·감정 표현) 육안 관찰용. PoC 오염(수채화 폴백) 회피.
 * spec: docs/superpowers/specs/2026-07-10-image-quality-baseline-and-quickwin-design.md
 *
 * 사용: node scripts/measure_render_baseline.ts [theme=adventure] [seed=1] [A|B] [styleIdx=0]
 *   styleIdx: 0=3D CGI, 1=애니 치비, 2=크레용. OPENAI_API_KEY + GEMINI_API_KEY 필요.
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import {
  buildStorybookSystemPrompt, getStorybookToolDefinition, buildStoryBible,
  type StorybookPromptContext,
} from "../supabase/functions/_shared/prompts/index.ts";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import { buildImageGenerationConfig } from "../supabase/functions/_shared/prompts/imageGenerationConfig.ts";
import { extractCharacterAppearance } from "../supabase/functions/_shared/pipeline/characterLock.ts";
import { getImageModelUrl, PAGE_MODEL_PRIMARY, CHARACTER_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";
import type { MainCharacter, WriterLevel, StoryTheme, BookLanguage, FactPack } from "../supabase/functions/_shared/types.ts";

// ── env 로드 ──
function loadKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(new RegExp(`^${name}=["']?([^"'\\n]+)["']?`));
      if (m) return m[1];
    }
  }
  return undefined;
}
const OPENAI_API_KEY = loadKey("OPENAI_API_KEY");
const GEMINI_API_KEY = loadKey("GEMINI_API_KEY");
if (!OPENAI_API_KEY || !GEMINI_API_KEY) { console.error("OPENAI_API_KEY/GEMINI_API_KEY 필요"); process.exit(1); }

// bookTypes.ts CHARACTER_VISUAL_STYLE_VARIANTS 와 동기 (프론트 import 회피 위해 인라인)
const STYLE_VARIANTS = [
  `3D cute CGI character.\nSoft warm lighting, glossy eyes with white catchlights.\nSmooth fur/skin, rounded chubby proportions.`,
  `2D anime chibi character.\nClean lineart, flat cel shading, bright colors.\nVery large sparkly eyes, super-deformed proportions.`,
  `Crayon pastel children's book illustration.\nHand-drawn wax crayon texture with visible soft grain strokes.\nBold simplified shapes, thick rounded outlines, warm playful palette.`,
];
const STYLE_LABEL = ["3D CGI", "애니 치비", "크레용"];

const [theme = "adventure", seedArg = "1", pickArg = "A", styleArg = "0"] =
  process.argv.slice(2).filter((a) => !a.startsWith("--"));
const seed = Number(seedArg);
const pick: 0 | 1 = pickArg.toUpperCase() === "B" ? 1 : 0;
const styleIdx = Math.max(0, Math.min(2, Number(styleArg) || 0));
const heroName = "별이", childName = "민준";
const OUT = `/private/tmp/claude-501/-Users-jueunlee/6581b622-b464-4c16-9755-7a7013ce07ba/scratchpad/mb-baseline-${theme}-s${seed}-style${styleIdx}`;
mkdirSync(OUT, { recursive: true });

// ── 책 생성 (M-A와 동일 조립) ──
const answers: QaPair[] = [];
for (let q = 1; q <= 10; q++) {
  const state = deriveGameStateV2(answers, theme, seed);
  const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
  const c = t.choices[q === 3 ? pick : 0];
  answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
}
const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
// 별이 = 장면 묘사와 일치하는 child 외형 (초상·앵커 일관용)
const CHILD_DESC = "A child named 별이, 5-6 years old, soft medium-length dark hair, bright curious brown eyes, comfortable casual clothes in warm colors, cute build.";
const character: MainCharacter = {
  id: "preview", name: heroName, personality: "용감하고 호기심 많은",
  characterType: "fantasy", description: CHILD_DESC,
} as unknown as MainCharacter;
const level: WriterLevel = "sprout";
const promptContext: StorybookPromptContext = {
  character, level, theme: theme as StoryTheme, language: "ko" as BookLanguage,
  finalTitle: book.titleSuggestions[0],
  outline20: book.outline20 as StorybookPromptContext["outline20"],
  factPack: book.factPack as unknown as FactPack,
  storyBible: buildStoryBible(character, level, theme as StoryTheme),
  storyGenV2: true,
} as StorybookPromptContext;

console.log(`[gen] 책 생성 중… (${theme} s${seed} ${pickArg} · 스타일=${STYLE_LABEL[styleIdx]})`);
const t0 = Date.now();
const res = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
  body: JSON.stringify({
    model: "gpt-4o",
    messages: [
      { role: "system", content: buildStorybookSystemPrompt(promptContext) },
      { role: "user", content: "위 Outline20과 mustInclude의 방향·소재를 따라 20페이지 동화책을 생성하세요. 모든 이미지 프롬프트에 Character Anchor와 Style Kit를 복사하세요." },
    ],
    tools: [getStorybookToolDefinition("ko" as BookLanguage, undefined)],
    tool_choice: { type: "function", function: { name: "create_storybook" } },
    temperature: 0.7,
  }),
  signal: AbortSignal.timeout(110_000),
});
if (!res.ok) { console.error("OpenAI error", res.status, await res.text()); process.exit(1); }
const gptData = await res.json();
const pages = JSON.parse(gptData.choices[0].message.tool_calls[0].function.arguments).pages as
  Array<{ pageNumber: number; storyText: string; sceneDescription?: string }>;
const beats = book.outline20 as Array<{ page: number; beat: string; emotion?: string }>;
console.log(`[gen] pages=${pages.length} (${Date.now() - t0}ms)`);

// ── 3D(선택 스타일) StoryBible — populated visualAnchor (폴백 회피) ──
const storyBible = {
  characterName: heroName,
  characterType: "child",
  traits: ["용감함", "호기심 많음"],
  ability: "",
  visualAnchor: {
    description: CHILD_DESC,
    selectedImageUrl: "",
    signatureFeatures: ["5-6세 어린이", "짙은 중간길이 머리·밝은 갈색 눈", "따뜻한 색 편안한 캐주얼 옷"],
    artStyle: STYLE_VARIANTS[styleIdx],
    appearance: undefined as unknown,
  },
  behaviorRules: [],
  signatureItem: "",
  consistencyRules: ["모든 페이지에서 같은 얼굴·머리·옷·색을 유지", "포즈·표정·배경만 변경"],
};

// ── Gemini 이미지 호출 ──
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function genImage(model: string, body: unknown, attempts = 3): Promise<string> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(getImageModelUrl(model as never), {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY! },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`image ${model} HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
      const d = await r.json();
      const b64 = d?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data)?.inlineData?.data;
      if (!b64) throw new Error(`no image (${model})`);
      return b64 as string;
    } catch (e) { lastErr = e; if (i < attempts) { console.warn(`  ↻ ${i}: ${(e as Error).message}`); await sleep(1500 * i); } }
  }
  throw lastErr;
}

// 초상 (선택 스타일) — 프로덕션 초상 config(aspectRatio 미설정)
const styleTag = ["soft 3D Pixar-style CGI", "2D anime chibi style", "crayon pastel hand-drawn style"][styleIdx];
console.log(`[portrait] 생성 중…`);
const portraitB64 = await genImage(CHARACTER_MODEL_PRIMARY, {
  contents: [{ role: "user", parts: [{ text: `Full-body character portrait, front-facing, plain solid white background, ${styleTag} children's book illustration. ${CHILD_DESC} Clear, friendly, centered, no text.` }] }],
  generationConfig: { responseModalities: ["IMAGE"] },
});
writeFileSync(`${OUT}/_portrait.png`, Buffer.from(portraitB64, "base64"));

// 외형 추출 (절대룰 #8 dual anchor)
try {
  storyBible.visualAnchor.appearance = await extractCharacterAppearance(`data:image/png;base64,${portraitB64}`, heroName, GEMINI_API_KEY!);
  console.log(`[appearance] 추출 완료`);
} catch (e) { console.warn(`[appearance] 추출 실패(초상-only 진행): ${(e as Error).message}`); }

const portraitPart = { inlineData: { mimeType: "image/png", data: portraitB64 } };

// ── 20p 렌더 (동시성 5, 프로덕션 미러) ──
console.log(`[render] 20p 렌더 중 (동시성 5)…`);
const tR = Date.now();
let done = 0;
async function renderPage(p: { pageNumber: number; sceneDescription?: string }): Promise<void> {
  const prompt = buildPageImagePrompt(character, p.pageNumber, p.sceneDescription ?? "", undefined,
    storyBible as never, { attachedReferencePortrait: true, theme: theme as StoryTheme });
  const b64 = await genImage(PAGE_MODEL_PRIMARY, {
    contents: [{ role: "user", parts: [portraitPart, { text: prompt }] }],
    generationConfig: buildImageGenerationConfig("page"),
  });
  writeFileSync(`${OUT}/p${String(p.pageNumber).padStart(2, "0")}.png`, Buffer.from(b64, "base64"));
  console.log(`  ✓ p${p.pageNumber} (${++done}/20)`);
}
const queue = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
async function worker() { let p; while ((p = queue.shift())) await renderPage(p); }
await Promise.all(Array.from({ length: 5 }, worker));
console.log(`[render] 완료 (${Date.now() - tR}ms)`);

// ── 육안 HTML 시트 ──
const cells = pages.sort((a, b) => a.pageNumber - b.pageNumber).map((p) => {
  const b = beats.find((x) => x.page === p.pageNumber);
  return `<figure><img src="./p${String(p.pageNumber).padStart(2, "0")}.png" loading="lazy">
<figcaption><b>p${p.pageNumber}</b> · ${b?.emotion ?? ""}<br><span>${(b?.beat ?? "").slice(0, 60)}</span></figcaption></figure>`;
}).join("\n");
writeFileSync(`${OUT}/index.html`, `<!doctype html><meta charset="utf-8"><title>M-B 베이스라인 — ${theme} s${seed} ${STYLE_LABEL[styleIdx]}</title>
<style>body{font-family:system-ui;margin:20px;background:#fafafa}h1{font-size:18px}
.grid{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;width:260px}
img{width:260px;height:260px;object-fit:cover;border:1px solid #ccc;border-radius:8px;background:#fff}
figcaption{font-size:12px;color:#444}figcaption span{color:#888}</style>
<h1>M-B 베이스라인 · 《${book.titleSuggestions[0]}》 · 스타일=${STYLE_LABEL[styleIdx]} · 배경진실=${JSON.stringify((book.factPack as { keyLocations?: string[] }).keyLocations)}</h1>
<p>초상: <img src="./_portrait.png" style="width:120px;height:auto;vertical-align:middle;border:1px solid #ccc">
5축 육안: 화풍일관 · 흰edge · 글자누출 · 조연(토끼/파랑새) 일관 · 감정 표정</p>
<div class="grid">${cells}</div>`);

console.log(`\n[done] ${OUT}/index.html`);
console.log(`[cost] gpt-4o 1 + Gemini 초상1+추출1+페이지20 ≈ $0.9~1.0 (실측: 아래 로그 timing 참고)`);
