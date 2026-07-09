/**
 * poc_side_char_consistency.ts — 사이드 인물 일관성 B(텍스트) vs B+(참조초상) 실생성 PoC.
 * spec: docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md
 * plan: docs/superpowers/plans/2026-07-09-side-char-consistency-poc.md
 * 실행: node scripts/poc_side_char_consistency.ts [seed=0] [passes=3]  (GEMINI_API_KEY 필요)
 * 제품 파이프라인 미배선 — orphan sideCharacterRegistry 함수를 실험이 소비할 뿐.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

export function simulateFriendshipBook(seed = 0, heroName = "별이", childName = "민준") {
  const theme = "friendship";
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
    const c = t.choices[0]; // A 경로 고정
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
  const keyChars = (book.factPack as { keyCharacters?: Array<{ name: string; role: string }> }).keyCharacters ?? [];
  const helperLabel = keyChars.find((c) => c.role === "helper")?.name ?? "친구";
  return {
    book: book as unknown as { outline20: Array<Record<string, unknown>>; factPack: Record<string, unknown> },
    helperLabel,
    heroName,
  };
}

export function findHelperPages(outline20: Array<Record<string, unknown>>, helperLabel: string) {
  return outline20
    .map((r) => ({ page: Number(r.page), beat: String(r.beat ?? "") }))
    .filter((r) => r.beat.includes(helperLabel));
}

import { createSideCharacter, buildSideCharacterLockBlocks } from "../supabase/functions/_shared/pipeline/sideCharacterRegistry.ts";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import type { PortraitAppearance, SideCharacterInfo } from "../supabase/functions/_shared/pipelineTypes.ts";
import type { MainCharacter, StoryTheme } from "../supabase/functions/_shared/types.ts";

// 손 저작 helper 외형 — friendship seed 0의 helper = "강아지"(동물)에 맞춤.
// 강한 시그니처(반다나·눈 위 점·방울)로 인지도/드리프트 테스트 최대화. 동물이라 사람보다 가혹한 조건.
// ⚠️ seed별 helper 종이 다르면(사람 등) 이 외형을 그 종에 맞게 재저작해야 함.
export const HELPER_APPEARANCE: PortraitAppearance = {
  hair: "짧고 부드러운 갈색 털, 왼쪽 눈 위에 또렷한 하얀 점무늬",
  eyes: "동그랗고 큰 까만 눈",
  face: "둥근 강아지 얼굴, 까만 코, 한쪽 귀만 접힘",
  build: "작고 통통한 강아지",
  outfit: "목에 두른 빨간 물방울무늬 반다나",
  accessories: "금색 작은 방울 목걸이",
  signature: "빨간 물방울무늬 반다나와 왼쪽 눈 위 하얀 점, 금색 방울은 항상 유지",
  fullDescription:
    "작고 통통한 갈색 강아지. 왼쪽 눈 위에 또렷한 하얀 점무늬, 한쪽 귀만 접힘, 까만 코, 동그란 까만 눈. " +
    "목에 빨간 물방울무늬 반다나와 금색 작은 방울.",
};

export function makeHelperSide(helperLabel: string): SideCharacterInfo {
  return createSideCharacter({
    name: helperLabel,
    role: "animal",
    relationship: "주인공의 단짝 강아지",
    appearance: HELPER_APPEARANCE,
    personality: "다정하고 씩씩한",
  });
}

export function makeMainCharacter(heroName: string): MainCharacter {
  return {
    id: "poc-main",
    name: heroName,
    personality: "용감하고 호기심 많은",
    characterType: "fantasy",
    description: `${heroName} — 5살 아이, 짧은 검은 곱슬머리, 큰 눈, 파란 후드티와 청바지, 하얀 운동화, 밝은 표정`,
  } as unknown as MainCharacter;
}

export function buildArmPagePrompt(
  main: MainCharacter,
  storyBible: unknown,
  helperSide: SideCharacterInfo,
  page: number,
  beat: string,
  arm: "B" | "Bplus",
): string {
  const base = buildPageImagePrompt(
    main, page, beat, undefined,
    storyBible as Parameters<typeof buildPageImagePrompt>[4],
    { attachedReferencePortrait: true, theme: "friendship" as StoryTheme },
  );
  const helperBlock = buildSideCharacterLockBlocks([helperSide]);
  const helperRefNote = arm === "Bplus"
    ? `\nREFERENCE PORTRAIT 2: The SECOND image in this request is ${helperSide.name}'s official portrait. Copy ONLY ${helperSide.name}'s character design (fur color, white eye patch, folded ear, red polka-dot bandana, golden bell, signature). Do NOT copy its plain white background.\n`
    : "";
  return [base, "", helperBlock, helperRefNote].join("\n");
}

import { buildImageGenerationConfig } from "../supabase/functions/_shared/prompts/imageGenerationConfig.ts";

export type InlineImagePart = { inlineData: { mimeType: string; data: string } };

export function buildImageRequestBody(promptText: string, refParts: InlineImagePart[]) {
  return {
    contents: [{ role: "user", parts: [...refParts, { text: promptText }] }],
    generationConfig: buildImageGenerationConfig("page"),
  };
}

export function portraitBody(description: string) {
  const prompt =
    `Full-body character portrait, front-facing, plain solid white background, ` +
    `soft 3D Pixar-style children's book illustration. ${description}. Clear, friendly, centered, no text.`;
  return buildImageRequestBody(prompt, []);
}

export type DriftScore = { hair: number; face: number; outfit: number; signature: number };

export function parseJudgeScores(raw: string): DriftScore {
  const clamp = (n: unknown) => Math.max(0, Math.min(5, Math.round(Number(n)) || 0));
  let obj: Record<string, unknown> = {};
  try {
    obj = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) { try { obj = JSON.parse(m[0]); } catch { obj = {}; } }
  }
  return { hair: clamp(obj.hair), face: clamp(obj.face), outfit: clamp(obj.outfit), signature: clamp(obj.signature) };
}

export function armIsConsistent(scores: DriftScore[]): boolean {
  if (scores.length === 0) return false;
  const avg = scores.reduce((s, x) => s + (x.hair + x.face + x.outfit + x.signature) / 4, 0) / scores.length;
  const sigMax = Math.max(...scores.map((x) => x.signature));
  return avg <= 2 && sigMax <= 1;
}

export function decideOutcome(bOk: boolean, bPlusOk: boolean): string {
  if (bOk) return "B(텍스트)만으로 helper 일관 → orphan 배선(Tier-2 실제추출 검증 후). C 불필요.";
  if (bPlusOk) return "B 드리프트, B+(참조초상) 일관 → B+ 채택(Tier-2 실제추출 검증 후).";
  return "B·B+ 둘 다 드리프트 → C(인터리브) 에스컬레이트 PoC 필요.";
}

export type SheetRow = { arm: "B" | "Bplus"; pass: number; page: number; file: string };

export function buildComparisonSheetHtml(rows: SheetRow[], helperLabel: string): string {
  const armName = (a: string) => (a === "Bplus" ? "Arm B+ (참조초상)" : "Arm B (텍스트만)");
  const sections = (["B", "Bplus"] as const).map((arm) => {
    const armRows = rows.filter((r) => r.arm === arm);
    const passes = [...new Set(armRows.map((r) => r.pass))].sort((a, b) => a - b);
    const passBlocks = passes.map((pass) => {
      const cells = armRows.filter((r) => r.pass === pass).sort((a, b) => a.page - b.page)
        .map((r) => `<figure><img src="./${r.file}" alt="${arm} pass${pass} p${r.page}" loading="lazy"><figcaption>p${r.page}</figcaption></figure>`)
        .join("\n");
      return `<h3>패스 ${pass}</h3>\n<div class="grid">${cells}</div>`;
    }).join("\n");
    return `<section><h2>${armName(arm)}</h2>${passBlocks}</section>`;
  }).join("\n");

  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<title>사이드 인물 일관성 PoC — ${helperLabel}</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px;background:#fafafa;color:#111}
h1{font-size:20px} h2{margin-top:32px;border-bottom:2px solid #ddd;padding-bottom:4px}
.grid{display:flex;flex-wrap:wrap;gap:12px}
figure{margin:0;width:180px} img{width:180px;height:180px;object-fit:cover;border:1px solid #ccc;border-radius:8px;background:#fff}
figcaption{font-size:12px;text-align:center;color:#555}
</style></head><body>
<h1>사이드 인물 일관성 PoC — helper "${helperLabel}"</h1>
<p>같은 helper가 페이지·패스 간 같은 인물로 보이는가? Arm B(텍스트만) vs Arm B+(참조초상). 육안이 1차 판정.</p>
${sections}
</body></html>`;
}

// ──────────────────────────────────────────────────────────────
// 네트워크 계층 + 오케스트레이션 (GEMINI_API_KEY 필요; import 시 실행 안 됨)
// ──────────────────────────────────────────────────────────────
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { getImageModelUrl, PAGE_MODEL_PRIMARY, CHARACTER_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";
import { buildStoryBible } from "../supabase/functions/_shared/prompts/index.ts";
import type { WriterLevel } from "../supabase/functions/_shared/types.ts";

const OUT_DIR = "docs/content/poc-side-char";

export function loadGeminiKey(): string | null {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(/^GEMINI_API_KEY=["']?([^"'\n]+)["']?/);
      if (m) return m[1];
    }
  }
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 순차 one-shot이라 프론트 재시도가 없음 → transient 503/타임아웃이 전체 run을 날리지 않도록 가벼운 재시도.
async function generateImage(apiKey: string, model: string, body: unknown, attempts = 3): Promise<string> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(getImageModelUrl(model as never), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`image ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      const part = data?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data);
      const b64 = part?.inlineData?.data as string | undefined;
      if (!b64) throw new Error(`no image in response (${model})`);
      return b64;
    } catch (e) {
      lastErr = e;
      if (i < attempts) { console.warn(`  ↻ 재시도 ${i}/${attempts - 1}: ${(e as Error).message}`); await sleep(1500 * i); }
    }
  }
  throw lastErr;
}

async function judgeArm(apiKey: string, helperLabel: string, imagesB64: string[]): Promise<DriftScore> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const parts = [
    ...imagesB64.map((data) => ({ inlineData: { mimeType: "image/png", data } })),
    { text:
      `이 이미지들은 한 그림책의 서로 다른 페이지에 등장하는 같은 사이드 캐릭터 "${helperLabel}"입니다. ` +
      `페이지 간 외형이 얼마나 달라지는지(드리프트) 축별 0-5로 채점하세요. 0=모든 페이지에서 완전히 동일, 5=완전히 다른 인물. ` +
      `signature = 시그니처 요소(반다나·눈 위 점·방울 등 고정 소품) 유지도. ` +
      `JSON만 출력: {"hair":n,"face":n,"outfit":n,"signature":n}` },
  ];
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json" } }),
  });
  if (!res.ok) throw new Error(`judge HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const raw = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p?.text).filter(Boolean).join("") || "{}";
  return parseJudgeScores(raw);
}

export async function runPoc(apiKey: string, seed = 0, passes = 3) {
  mkdirSync(OUT_DIR, { recursive: true });
  const { book, helperLabel, heroName } = simulateFriendshipBook(seed);
  const helperPages = findHelperPages(book.outline20, helperLabel);
  if (helperPages.length === 0) throw new Error(`helper "${helperLabel}" 등장 페이지 0 — seed 변경 필요`);
  console.log(`helper="${helperLabel}" pages=${helperPages.map((p) => p.page).join(",")} passes=${passes}`);

  const main = makeMainCharacter(heroName);
  const storyBible = buildStoryBible(main, "sprout" as WriterLevel, "friendship" as StoryTheme);
  const helperSide = makeHelperSide(helperLabel);

  // 주인공 초상 = 상수(1회 생성, 전 arm·패스 공유)
  const mainPortrait = await generateImage(apiKey, CHARACTER_MODEL_PRIMARY, portraitBody(main.description ?? heroName));
  writeFileSync(`${OUT_DIR}/_main_portrait.png`, Buffer.from(mainPortrait, "base64"));
  const mainPart: InlineImagePart = { inlineData: { mimeType: "image/png", data: mainPortrait } };

  const rows: SheetRow[] = [];
  const judgeByArm: Record<"B" | "Bplus", DriftScore[]> = { B: [], Bplus: [] };

  for (const arm of ["B", "Bplus"] as const) {
    for (let pass = 1; pass <= passes; pass++) {
      // B+: 매 패스 helper 초상 새로(재현성 측정)
      const helperPart: InlineImagePart | null = arm === "Bplus"
        ? { inlineData: { mimeType: "image/png", data: await generateImage(apiKey, CHARACTER_MODEL_PRIMARY, portraitBody(HELPER_APPEARANCE.fullDescription)) } }
        : null;
      if (helperPart) writeFileSync(`${OUT_DIR}/_helper_portrait_pass${pass}.png`, Buffer.from(helperPart.inlineData.data, "base64"));
      const passImgs: string[] = [];
      for (const { page, beat } of helperPages) {
        const prompt = buildArmPagePrompt(main, storyBible, helperSide, page, beat, arm);
        const refParts = helperPart ? [mainPart, helperPart] : [mainPart];
        const img = await generateImage(apiKey, PAGE_MODEL_PRIMARY, buildImageRequestBody(prompt, refParts));
        const file = `${arm}_pass${pass}_p${page}.png`;
        writeFileSync(`${OUT_DIR}/${file}`, Buffer.from(img, "base64"));
        rows.push({ arm, pass, page, file });
        passImgs.push(img);
        console.log(`  ✓ ${file}`);
      }
      judgeByArm[arm].push(await judgeArm(apiKey, helperLabel, passImgs));
    }
  }

  writeFileSync(`${OUT_DIR}/index.html`, buildComparisonSheetHtml(rows, helperLabel));
  const bOk = armIsConsistent(judgeByArm.B);
  const bPlusOk = armIsConsistent(judgeByArm.Bplus);
  console.log("\n" + JSON.stringify({
    helperLabel, helperPages: helperPages.map((p) => p.page),
    judgeByArm, bOk, bPlusOk,
    decision: decideOutcome(bOk, bPlusOk),
    sheet: `${OUT_DIR}/index.html`,
  }, null, 2));
}

// ── 가드된 main (import 시 실행 안 됨) ──
const invokedDirectly = !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const apiKey = loadGeminiKey();
  if (!apiKey) {
    console.error("GEMINI_API_KEY 없음 — .env에 `GEMINI_API_KEY=...` 추가 후 재실행.");
    process.exit(1);
  }
  const seed = Number(process.argv[2] ?? "0");
  const passes = Number(process.argv[3] ?? "3");
  await runPoc(apiKey, seed, passes);
}
