/**
 * bookPageRender.ts — 「책 한 쪽의 이미지 프롬프트」를 조립하는 **한 곳**.
 *
 * ## 왜 꺼냈나 (2026-09-05 · 48권 통독 라운드)
 * 통독 검수의 전제는 **「내가 판정하는 그림 = 아이가 받는 그림」**이다. 검수 렌더러가 조립을
 * 따로 베껴 쓰면 그 전제가 조용히 깨진다 — 프롬프트가 갈려도 화면엔 아무 표시가 안 난다.
 * 그래서 `gen_sample_book.ts`(랜딩 샘플북)와 `render_book_review.ts`(통독)가 **같은 함수**를
 * 부른다. 프롬프트 본체는 원래부터 프로덕션 모듈(`_shared/prompts/image.ts`)이고, 여기 있는 것은
 * 그 모듈에 **무엇을 넘길지**(초상 참조 첨부·조연 앵커·SceneSpec) 뿐이다.
 *
 * 🔴 조연 참조는 `sceneSpec.cast`가 정한다 — 그 쪽에 안 나오는 조연의 초상을 붙이면 모델이
 *    빈자리에 그려 넣는다. `castRefs`가 없으면(스펙 미탑재) **아무도 안 붙이는 쪽**이 안전한
 *    기본값이다(옛 인라인 코드의 `castRefs ? … : false`를 그대로 옮겼다).
 */
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import type { MainCharacter, StoryTheme } from "../supabase/functions/_shared/types.ts";

/** 화풍 슬롯 — `bookTypes.ts` CHARACTER_VISUAL_STYLE_VARIANTS와 같은 문자열(프런트 import 회피). */
export const STYLE_VARIANTS = [
  `3D cute CGI character.\nSoft warm lighting, glossy eyes with white catchlights.\nSmooth fur/skin, rounded chubby proportions.`,
  `2D anime chibi character.\nClean lineart, flat cel shading, bright colors.\nVery large sparkly eyes, super-deformed proportions.`,
  `Crayon pastel children's book illustration.\nHand-drawn wax crayon texture with visible soft grain strokes.\nBold simplified shapes, thick rounded outlines, warm playful palette.`,
];

/** 조연 초상 프롬프트의 화풍 꼬리표 — 본문 화풍과 짝이 맞아야 한 권처럼 보인다. */
export const PORTRAIT_STYLE_TAG = [
  "soft 3D Pixar-style CGI",
  "2D anime chibi style",
  "crayon pastel hand-drawn style",
];

export type HeroSpec = {
  name: string; type: string; typeKo: string; signatureItem: string; accentColor: string;
};

/** 주인공 외모 문장 — 초상과 본문 삽화가 같은 문장을 본다. */
export function heroDescription(hero: HeroSpec, world: "animal" | "human"): string {
  return world === "human"
    ? `A child named ${hero.name}, 5-6 years old, soft medium-length dark hair, bright curious brown eyes, comfortable casual clothes with ${hero.accentColor} accents, wearing a ${hero.signatureItem}, cute build.`
    : `A cute young ${hero.type} character named ${hero.name}, bright curious eyes, ${hero.accentColor} accent color, wearing a ${hero.signatureItem}, chubby rounded proportions.`;
}

export function buildBookCharacter(id: string, hero: HeroSpec, world: "animal" | "human"): MainCharacter {
  return {
    id, name: hero.name, personality: "다정하고 용감한",
    characterType: world === "human" ? "human" : "animal",
    description: heroDescription(hero, world),
  } as unknown as MainCharacter;
}

export function buildBookStoryBible(
  hero: HeroSpec, world: "animal" | "human", styleIdx: number, appearance: unknown,
) {
  return {
    characterName: hero.name,
    characterType: world === "human" ? "child" : "animal",
    traits: ["다정함", "용감함"], ability: "",
    visualAnchor: {
      description: heroDescription(hero, world), selectedImageUrl: "",
      signatureFeatures: [hero.typeKo, `${hero.accentColor} 강조색`, hero.signatureItem],
      artStyle: STYLE_VARIANTS[styleIdx],
      appearance,
    },
    behaviorRules: [], signatureItem: hero.signatureItem,
    consistencyRules: ["모든 페이지에서 같은 얼굴·머리·옷·색을 유지", "포즈·표정·배경만 변경"],
  };
}

export type CastPortrait = { name: string; appearance: unknown } | null;

/** 이 쪽에 조연 초상을 붙일 것인가 — `sceneSpec.cast`가 유일한 근거. */
export function castNeeds(spec: SceneSpec | undefined, helperName?: string, helpeeName?: string) {
  const castRefs = spec?.cast?.map((c) => c.ref) ?? null;
  return {
    helper: !!helperName && (castRefs ? castRefs.includes("helper") : false),
    helpee: !!helpeeName && (castRefs ? castRefs.includes("helpee") : false),
  };
}

/**
 * 한 쪽의 프롬프트. `gen_sample_book.ts`의 인라인 조립을 **그대로** 옮긴 것이라
 * 옮기기 전후로 문자열이 바이트 동일해야 한다(`bookPageRender.test.ts`가 센다).
 */
export function buildBookPagePrompt(args: {
  character: MainCharacter;
  page: number;
  spec?: SceneSpec;
  storyBible: unknown;
  theme: StoryTheme;
  helper: CastPortrait;
  helpee: CastPortrait;
}): { prompt: string; needHelper: boolean; needHelpee: boolean } {
  const { character, page, spec, storyBible, theme, helper, helpee } = args;
  const need = castNeeds(spec, helper?.name, helpee?.name);
  const prompt = buildPageImagePrompt(character, page, spec?.action ?? "", undefined, storyBible as never, {
    attachedReferencePortrait: true,
    theme,
    ...(need.helper && helper
      ? { helperAnchor: { name: helper.name, appearance: helper.appearance as never }, helperReferenceAttached: true }
      : {}),
    ...(need.helpee && helpee
      ? { helpeeAnchor: { name: helpee.name, appearance: helpee.appearance as never }, helpeeReferenceAttached: true }
      : {}),
    ...(spec ? { sceneSpec: spec } : {}),
  });
  return { prompt, needHelper: need.helper, needHelpee: need.helpee };
}
