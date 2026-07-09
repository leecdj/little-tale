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
