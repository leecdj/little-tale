/**
 * pilot_scene_spec_render.ts — Step 6 파일럿 렌더 (SceneSpec 육안 게이트용).
 *   measure_render_baseline.ts의 실경로 렌더를 SceneSpec 파이프라인으로 갈아끼운 것.
 *   before = 2026-07-17 실플레이 스크린샷 10장. after = 이 스크립트 산출물.
 * spec: docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md (Step 6)
 *
 * 프로덕션과의 차이(의도적):
 *   - HTTP/엣지 레이어 생략(Gemini 직접 호출) — 프롬프트 조립은 동일 모듈 사용.
 *   - helper/helpee 초상은 generate-character-images 엣지 대신 동일 customTypeDescription 문구로 직접 생성.
 *   - 업로드 생략(inlineData 직접 첨부) — 참조 첨부 의미는 동일.
 *
 * 사용:
 *   node scripts/pilot_scene_spec_render.ts [theme=friendship] [seed=0] [A|B] [animal|human] [styleIdx=0]
 *   --no-spec  : SceneSpec 미전달(폴백 경로) — A/B 대조군용
 *   --pages=1,4,9,11,17 : 일부 페이지만 렌더(비용 절약)
 *   PILOT_REUSE_PORTRAITS=<이전 산출 폴더> : 초상을 새로 굽지 않고 그 폴더 것을 쓴다(전후 대조용)
 *   OPENAI_API_KEY + GEMINI_API_KEY 필요(.env 자동 로드).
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
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import { buildHelperPortraitDescription } from "../src/lib/helperPortraitPrompt.ts";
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
const STYLE_TAG = ["soft 3D Pixar-style CGI", "2D anime chibi style", "crayon pastel hand-drawn style"];

const positional = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const [theme = "friendship", seedArg = "0", pickArg = "A", worldArg = "animal", styleArg = "0"] = positional;
const seed = Number(seedArg);
const pick: 0 | 1 = pickArg.toUpperCase() === "B" ? 1 : 0;
const world: "human" | "animal" = worldArg === "human" ? "human" : "animal";
const styleIdx = Math.max(0, Math.min(2, Number(styleArg) || 0));
const useSpec = !process.argv.includes("--no-spec");
const pagesArg = process.argv.find((a) => a.startsWith("--pages="));
const onlyPages = pagesArg ? new Set(pagesArg.slice(8).split(",").map(Number)) : null;

const heroName = "별이", childName = "민준";
// PILOT_OUT_DIR로 오버라이드 가능 — 기본값은 이 스크립트를 만든 세션의 scratchpad(세션 밖에서는 반드시 오버라이드)
const SCRATCH = process.env.PILOT_OUT_DIR ??
  "/private/tmp/claude-501/-Users-jueunlee/6ea0d6a7-c610-4b44-858b-7b741c3aa880/scratchpad";
const OUT = `${SCRATCH}/pilot-${theme}-s${seed}${pickArg.toUpperCase()}-${world}${useSpec ? "" : "-nospec"}`;
mkdirSync(OUT, { recursive: true });

// ── 책 생성 (baseline과 동일 조립) ──
const answers: QaPair[] = [];
for (let q = 1; q <= 10; q++) {
  const state = deriveGameStateV2(answers, theme, seed);
  const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
  const c = t.choices[q === 3 ? pick : 0];
  answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
}
const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });

// ── --dry: API 콜 0회로 조립 결과만 확인(스크립트 자체 검증용) ──
if (process.argv.includes("--dry")) {
  type DryChar = { name: string; role?: string; trait?: string; traitByWorld?: Record<string, string> };
  const kc = (book.factPack as { keyCharacters?: DryChar[] }).keyCharacters ?? [];
  const he = kc.find((c) => c.role === "helpee");
  console.log(`제목: ${book.titleSuggestions[0]}`);
  console.log(`keyCharacters: ${kc.map((c) => `${c.role}=${c.name}`).join(" · ")}`);
  console.log(`traitByWorld[${world}] = ${he?.traitByWorld?.[world] ?? `(미저작 → 폴백: ${he?.trait ?? "-"})`}`);
  const ol = book.outline20 as Array<{ page: number; emotion?: string; sceneSpec?: SceneSpec }>;
  console.log(`sceneSpec 방출 = ${ol.filter((o) => o.sceneSpec).length}/20\n`);
  for (const o of ol) {
    const s = o.sceneSpec;
    console.log(`p${String(o.page).padStart(2)} | ${(o.emotion ?? "").padEnd(10)} | crowd=${(s?.crowd ?? "-").padEnd(12)} | ${(s?.cast ?? []).map((c) => c.ref).join("+") || "(spec 없음)"}`);
    if (s) console.log(`      place=${s.place ?? "-"} | ${s.action.slice(0, 100)}`);
  }
  process.exit(0);
}

// 주인공 외형 — world에 맞춰 선택(traitByWorld 검증의 전제: 주인공 세계관)
// ⚠️ 텍스트 앵커는 **셀 수 있는 부위(귀·꼬리·뿔)의 형태를 단정하지 않는다.**
//   초상 Vision 추출(visualAnchor.appearance)이 같은 부위를 다르게 서술하면, 양쪽 다
//   "Maintain EXACT appearance"로 걸려 모델이 **고르지 않고 더한다** → 귀 4개.
//   파일럿 실측(2026-07-18 A권): 텍스트 "long rounded ears" vs 추출 "long, floppy ears" → 귀 2쌍.
//   사람은 머리카락이 셀 수 있는 부위가 아니라 이 충돌이 안 생긴다(B권 20장 무결).
const CHILD_DESC = world === "human"
  ? "A child named 별이, 5-6 years old, soft medium-length dark hair, bright curious brown eyes, comfortable casual clothes in warm colors, cute build."
  /* 🔴 [2026-09-02 편집장 지적 「토끼 귀가 왜 또 축 쳐져 있냐」] 귀 형태를 **안 적었더니** 모델이
     기본값(늘어진 롭이어)으로 그렸다. 제품은 안 그렇다 — `generate-character-images`의 rabbit
     프리셋이 「exactly two long ears held straight up」으로 못 박는다(2026-08-01 5/5 실측).
     즉 이 하네스만 제품이 안 쓰는 토끼를 편집장에게 보여 주고 있었다. **제품 문구를 그대로 쓴다.**
     위 주석의 «귀 4개» 사고는 «형태를 적는 것» 자체가 아니라 「long fluffy ears standing upright」
     처럼 늘어짐과 섬을 한 명사구에 넣은 것이 원인이었다 — 개수를 못 박고 자세를 별개 절로
     떼면 재발하지 않는다(제품이 그 해법으로 살아 있다). */
  : "A cute young bunny character named 별이 with exactly two long ears held straight up, soft cream fur, bright curious brown eyes, wearing a warm-colored little jacket, chubby rounded proportions.";
const character: MainCharacter = {
  id: "pilot", name: heroName, personality: "다정하고 용감한",
  characterType: world === "human" ? "human" : "animal", description: CHILD_DESC,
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

console.log(`[gen] 책 생성 중… (${theme} s${seed} ${pickArg.toUpperCase()} · world=${world} · sceneSpec=${useSpec ? "ON" : "OFF"})`);
const t0 = Date.now();
/**
 * [15장 전환 2026-08-05] **저작된 책이면 GPT-4o를 부르지 않는다.**
 *
 * 이 파일럿은 책 본문이 LLM에서 오던 시절에 만들어져, 지금도 GPT-4o에게 "20페이지 동화책을
 * 생성하세요"라고 시킨 뒤 그 글을 렌더했다. 프로덕션은 **LLM 0콜 결정론 저작**이라
 * 아이가 실제로 보는 글과 **다른 글을 검수하게 된다**(그리고 15장이 아니라 20장이 나온다).
 * 전 쪽에 storyText가 있으면 그것이 곧 프로덕션 산출물이므로 그대로 쓴다.
 */
const authoredRows = (book.outline20 as Array<{ page: number; storyText?: string }>);
const fullyAuthored = authoredRows.length > 0 && authoredRows.every((r) => (r.storyText ?? "").trim().length > 0);
if (fullyAuthored) {
  console.log(`[gen] 저작본 사용 — GPT-4o 0콜 (${authoredRows.length}쪽)`);
}
const res = fullyAuthored ? null : await fetch("https://api.openai.com/v1/chat/completions", {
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
if (res && !res.ok) { console.error("OpenAI error", res.status, await res.text()); process.exit(1); }
type PilotPage = { pageNumber: number; storyText: string; sceneDescription?: string };
const pages: PilotPage[] = fullyAuthored
  ? authoredRows.map((r) => ({ pageNumber: r.page, storyText: r.storyText! }))
  : JSON.parse((await res!.json()).choices[0].message.tool_calls[0].function.arguments).pages;
type Outline = { page: number; beat: string; emotion?: string; sceneSpec?: SceneSpec };
const outline = book.outline20 as Outline[];
const specCount = outline.filter((o) => o.sceneSpec).length;
console.log(`[gen] pages=${pages.length} · sceneSpec ${specCount}/${outline.length} (${Date.now() - t0}ms)`);
if (useSpec && specCount === 0) { console.error("sceneSpec 0건 — v2 경로가 아님. 중단."); process.exit(1); }

// ── StoryBible (populated visualAnchor — 폴백 회피) ──
const storyBible = {
  characterName: heroName,
  characterType: world === "human" ? "child" : "animal",
  traits: ["다정함", "용감함"],
  ability: "",
  visualAnchor: {
    description: CHILD_DESC,
    selectedImageUrl: "",
    signatureFeatures: world === "human"
      ? ["5-6세 어린이", "짙은 중간길이 머리·밝은 갈색 눈", "따뜻한 색 편안한 캐주얼 옷"]
      : ["어린 토끼 — 긴 귀 정확히 둘, 곧게 위로", "크림색 털·밝은 갈색 눈", "따뜻한 색 작은 재킷"],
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

async function genPortrait(desc: string, file: string): Promise<string> {
  // [전후 대조 2026-08-22] 같은 초상을 재사용한다. 이 스크립트는 실행마다 초상을 새로 굽는데,
  //   프롬프트 개선의 전후를 비교할 때 그러면 **변수가 둘**이 된다(지시가 바뀐 건지 배우가 바뀐 건지
  //   구별이 안 된다). Gemini는 같은 프롬프트에도 매번 다르게 그리므로 초상만이라도 고정한다.
  const reuseDir = process.env.PILOT_REUSE_PORTRAITS;
  if (reuseDir && existsSync(`${reuseDir}/${file}`)) {
    const b64 = readFileSync(`${reuseDir}/${file}`).toString("base64");
    writeFileSync(`${OUT}/${file}`, Buffer.from(b64, "base64"));
    console.log(`  ↺ 초상 재사용: ${file}`);
    return b64;
  }
  const b64 = await genImage(CHARACTER_MODEL_PRIMARY, {
    contents: [{ role: "user", parts: [{ text: `Full-body character portrait, front-facing, plain solid white background, ${STYLE_TAG[styleIdx]} children's book illustration. ${desc} Clear, friendly, centered, no text.` }] }],
    generationConfig: { responseModalities: ["IMAGE"] },
  });
  writeFileSync(`${OUT}/${file}`, Buffer.from(b64, "base64"));
  return b64;
}

// ── 주인공 초상 + 외형 추출 (절대룰 #8 dual anchor) ──
console.log(`[portrait] 주인공…`);
const portraitB64 = await genPortrait(CHILD_DESC, "_portrait_hero.png");
try {
  storyBible.visualAnchor.appearance = await extractCharacterAppearance(`data:image/png;base64,${portraitB64}`, heroName, GEMINI_API_KEY!);
  console.log(`[appearance] 주인공 추출 완료`);
} catch (e) { console.warn(`[appearance] 실패(초상-only 진행): ${(e as Error).message}`); }

// ── helper / helpee 초상 (PreviewStory.startHelperPortrait 미러 — traitByWorld 선택 포함) ──
type KeyChar = { name: string; role?: string; trait?: string; traitByWorld?: Record<string, string>; humanForm?: "kin" | "peer" };
const keyChars = (book.factPack as { keyCharacters?: KeyChar[] }).keyCharacters ?? [];
const helperChar = keyChars.find((c) => c.role === "helper");
const helpeeChar = keyChars.find((c) => c.role === "helpee");
const helpeeTrait = helpeeChar?.traitByWorld?.[world] ?? helpeeChar?.trait ?? "";
console.log(`[cast] helper=${helperChar?.name ?? "-"} · helpee=${helpeeChar?.name ?? "-"}`);
console.log(`[traitByWorld/${world}] ${helpeeTrait || "(미저작 — trait 폴백)"}`);

async function sidePortrait(name: string, trait: string, file: string, humanForm?: "kin" | "peer") {
  // 프로덕션(helperPortrait.ts)과 **같은 순수 함수**를 부른다 — 문구 복제로 인한 미러 드리프트 제거.
  const desc = buildHelperPortraitDescription(name, trait, {
    world: world === "human" ? "human" : "animal",
    heroSpeciesKo: world === "human" ? "어린이" : "토끼", // CHILD_DESC와 동기
    humanForm,
  });
  const b64 = await genPortrait(desc, file);
  let appearance: unknown;
  try { appearance = await extractCharacterAppearance(`data:image/png;base64,${b64}`, name, GEMINI_API_KEY!); }
  catch (e) { console.warn(`[appearance] ${name} 실패: ${(e as Error).message}`); }
  return { b64, appearance };
}
console.log(`[portrait] 조연…`);
const helper = helperChar?.name ? await sidePortrait(helperChar.name, helperChar.trait ?? "", "_portrait_helper.png", helperChar.humanForm) : null;
const helpee = helpeeChar?.name ? await sidePortrait(helpeeChar.name, helpeeTrait, "_portrait_helpee.png") : null;

const heroPart = { inlineData: { mimeType: "image/png", data: portraitB64 } };
const helperPart = helper ? { inlineData: { mimeType: "image/png", data: helper.b64 } } : null;
const helpeePart = helpee ? { inlineData: { mimeType: "image/png", data: helpee.b64 } } : null;

// ── 페이지 렌더 (동시성 5, 프로덕션 등장판정 미러) ──
const targets = pages
  .filter((p) => !onlyPages || onlyPages.has(p.pageNumber))
  .sort((a, b) => a.pageNumber - b.pageNumber);
console.log(`[render] ${targets.length}p 렌더 중 (동시성 5)…`);
const tR = Date.now();
let done = 0;
const rows: Array<{ page: number; emotion: string; cast: string[]; place: string; crowd: string; action: string; beat: string }> = [];

async function renderPage(p: { pageNumber: number; sceneDescription?: string }): Promise<void> {
  const o = outline.find((x) => x.page === p.pageNumber);
  const spec = useSpec ? o?.sceneSpec : undefined;
  const scene = p.sceneDescription ?? "";
  // 등장판정: cast 있으면 단일 소스, 없으면 현행 폴백(이름 포함 OR helpee 페이지 힌트)
  const castRefs = spec?.cast?.map((c) => c.ref) ?? null;
  const needHelper = castRefs
    ? castRefs.includes("helper")
    : !!helperChar?.name && scene.includes(helperChar.name);
  const needHelpee = castRefs
    ? castRefs.includes("helpee")
    // [Step7② 2026-07-18] 프로덕션 미러 — pages 힌트 폴백 제거, cast 없으면 이름 포함 판정만.
    : !!helpeeChar?.name && scene.includes(helpeeChar.name);

  const prompt = buildPageImagePrompt(character, p.pageNumber, scene, undefined, storyBible as never, {
    attachedReferencePortrait: true,
    theme: theme as StoryTheme,
    ...(helperChar?.name && needHelper && helper
      ? { helperAnchor: { name: helperChar.name, appearance: helper.appearance as never }, helperReferenceAttached: true }
      : {}),
    ...(helpeeChar?.name && needHelpee && helpee
      ? { helpeeAnchor: { name: helpeeChar.name, appearance: helpee.appearance as never }, helpeeReferenceAttached: true }
      : {}),
    ...(spec ? { sceneSpec: spec } : {}),
  });

  const parts = [
    heroPart,
    ...(needHelper && helperPart ? [helperPart] : []),
    ...(needHelpee && helpeePart ? [helpeePart] : []),
    { text: prompt },
  ];
  const b64 = await genImage(PAGE_MODEL_PRIMARY, {
    contents: [{ role: "user", parts }],
    generationConfig: buildImageGenerationConfig("page"),
  });
  const pad = String(p.pageNumber).padStart(2, "0");
  writeFileSync(`${OUT}/p${pad}.png`, Buffer.from(b64, "base64"));
  writeFileSync(`${OUT}/p${pad}.prompt.txt`, prompt);
  rows.push({
    page: p.pageNumber,
    emotion: spec?.emotion ?? o?.emotion ?? "",
    cast: spec?.cast?.map((c) => `${c.ref}:${c.name}(${c.expression})`) ?? [`(폴백) hero${needHelper ? "+helper" : ""}${needHelpee ? "+helpee" : ""}`],
    place: spec?.place ?? "",
    crowd: spec?.crowd ?? "",
    action: spec?.action ?? scene.slice(0, 120),
    beat: o?.beat ?? "",
  });
  console.log(`  ✓ p${p.pageNumber} (${++done}/${targets.length})`);
}
const queue = [...targets];
async function worker() { let p; while ((p = queue.shift())) await renderPage(p); }
await Promise.all(Array.from({ length: 5 }, worker));
console.log(`[render] 완료 (${Date.now() - tR}ms)`);

// ── 라벨 매핑 육안 시트 (memory: card-review-artifact-format) ──
rows.sort((a, b) => a.page - b.page);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cells = rows.map((r) => `<figure>
<img src="./p${String(r.page).padStart(2, "0")}.png" loading="lazy">
<figcaption>
<b>p${r.page}</b> · <span class="emo">${esc(r.emotion)}</span> · <span class="crowd">crowd=${esc(r.crowd)}</span>
<div class="cast">${r.cast.map((c) => `<code>${esc(c)}</code>`).join(" ")}</div>
<div class="place">${esc(r.place)}</div>
<div class="act">${esc(r.action)}</div>
<details><summary>beat(원본)</summary><div class="beat">${esc(r.beat)}</div></details>
</figcaption></figure>`).join("\n");

writeFileSync(`${OUT}/index.html`, `<!doctype html><meta charset="utf-8">
<title>Step6 파일럿 · ${theme} s${seed}${pickArg.toUpperCase()} · ${world} · spec=${useSpec ? "ON" : "OFF"}</title>
<style>body{font-family:system-ui;margin:20px;background:#fafafa;color:#222}
h1{font-size:17px}.grid{display:flex;flex-wrap:wrap;gap:16px}figure{margin:0;width:300px}
img{width:300px;height:300px;object-fit:cover;border:1px solid #ccc;border-radius:8px;background:#fff}
figcaption{font-size:12px;line-height:1.5}.emo{color:#b45309;font-weight:600}.crowd{color:#0369a1}
.cast code{background:#eef2ff;padding:1px 4px;border-radius:3px;font-size:11px}
.place{color:#555}.act{color:#333;margin-top:3px}.beat{color:#888;font-size:11px}
.hdr img{width:110px;height:auto}</style>
<h1>Step 6 파일럿 · 《${esc(book.titleSuggestions[0])}》 · ${theme} s${seed}${pickArg.toUpperCase()} · world=${world} · sceneSpec=<b>${useSpec ? "ON" : "OFF"}</b> · 스타일=${STYLE_LABEL[styleIdx]}</h1>
<p class="hdr">참조 초상 —
주인공 ${heroName}: <img src="./_portrait_hero.png">
${helper ? `helper ${esc(helperChar!.name)}: <img src="./_portrait_helper.png">` : ""}
${helpee ? `helpee ${esc(helpeeChar!.name)}: <img src="./_portrait_helpee.png">` : ""}</p>
<p><b>traitByWorld[${world}]</b> = ${esc(helpeeTrait) || "<i>미저작(trait 폴백)</i>"}</p>
<p><b>육안 게이트</b> — ① 글자·말풍선 0 ② helpee 동일 개체 + 정체 일치 ③ cast 외 무단 등장 0 / cast 부재 0 ④ 표정 = 페이지 감정 ⑤ 주인공·helper 무회귀</p>
<div class="grid">${cells}</div>`);

writeFileSync(`${OUT}/rows.json`, JSON.stringify({ theme, seed, pick: pickArg.toUpperCase(), world, useSpec, title: book.titleSuggestions[0], helpeeTrait, rows }, null, 2));
console.log(`\n[done] ${OUT}/index.html`);
