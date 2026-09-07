/**
 * 조립부를 모듈로 꺼내면서 **프롬프트가 한 글자도 안 바뀌었는지** 센다.
 *
 * `gen_sample_book.ts`에 인라인으로 있던 코드를 아래 `legacy*`에 **그대로 베껴** 두고,
 * 새 모듈의 산출과 바이트 비교한다. 이 테스트가 깨지면 「검수하는 그림 = 아이가 받는 그림」이
 * 깨진 것이다 — 그때는 모듈이 아니라 이 테스트를 먼저 읽어야 한다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import type { MainCharacter, StoryTheme } from "../supabase/functions/_shared/types.ts";
import { buildReviewBook } from "./bookReviewAssemble.ts";
import { REVIEW_BOOKS } from "./bookReviewSpecs.ts";
import { buildBookCharacter, buildBookStoryBible, buildBookPagePrompt } from "./bookPageRender.ts";

// ── 옛 인라인 코드(gen_sample_book.ts @ 29795092) 그대로 ──
const LEGACY_STYLE_VARIANTS = [
  `3D cute CGI character.\nSoft warm lighting, glossy eyes with white catchlights.\nSmooth fur/skin, rounded chubby proportions.`,
  `2D anime chibi character.\nClean lineart, flat cel shading, bright colors.\nVery large sparkly eyes, super-deformed proportions.`,
  `Crayon pastel children's book illustration.\nHand-drawn wax crayon texture with visible soft grain strokes.\nBold simplified shapes, thick rounded outlines, warm playful palette.`,
];
type Hero = { name: string; type: string; typeKo: string; signatureItem: string; accentColor: string };
function legacyPieces(id: string, hero: Hero, world: "animal" | "human", styleIdx: number, appearance: unknown) {
  const CHILD_DESC = world === "human"
    ? `A child named ${hero.name}, 5-6 years old, soft medium-length dark hair, bright curious brown eyes, comfortable casual clothes with ${hero.accentColor} accents, wearing a ${hero.signatureItem}, cute build.`
    : `A cute young ${hero.type} character named ${hero.name}, bright curious eyes, ${hero.accentColor} accent color, wearing a ${hero.signatureItem}, chubby rounded proportions.`;
  const character = {
    id, name: hero.name, personality: "다정하고 용감한",
    characterType: world === "human" ? "human" : "animal", description: CHILD_DESC,
  } as unknown as MainCharacter;
  const storyBible = {
    characterName: hero.name,
    characterType: world === "human" ? "child" : "animal",
    traits: ["다정함", "용감함"], ability: "",
    visualAnchor: {
      description: CHILD_DESC, selectedImageUrl: "",
      signatureFeatures: [hero.typeKo, `${hero.accentColor} 강조색`, hero.signatureItem],
      artStyle: LEGACY_STYLE_VARIANTS[styleIdx],
      appearance,
    },
    behaviorRules: [], signatureItem: hero.signatureItem,
    consistencyRules: ["모든 페이지에서 같은 얼굴·머리·옷·색을 유지", "포즈·표정·배경만 변경"],
  };
  return { character, storyBible };
}
function legacyPrompt(a: {
  character: MainCharacter; page: number; spec?: SceneSpec; storyBible: unknown; theme: StoryTheme;
  helperChar?: { name: string }; helpeeChar?: { name: string }; helper: unknown; helpee: unknown;
}) {
  const castRefs = a.spec?.cast?.map((c) => c.ref) ?? null;
  const needHelper = !!a.helperChar?.name && (castRefs ? castRefs.includes("helper") : false);
  const needHelpee = !!a.helpeeChar?.name && (castRefs ? castRefs.includes("helpee") : false);
  return buildPageImagePrompt(a.character, a.page, a.spec?.action ?? "", undefined, a.storyBible as never, {
    attachedReferencePortrait: true,
    theme: a.theme,
    ...(needHelper && a.helper ? { helperAnchor: { name: a.helperChar!.name, appearance: (a.helper as { appearance: unknown }).appearance as never }, helperReferenceAttached: true } : {}),
    ...(needHelpee && a.helpee ? { helpeeAnchor: { name: a.helpeeChar!.name, appearance: (a.helpee as { appearance: unknown }).appearance as never }, helpeeReferenceAttached: true } : {}),
    ...(a.spec ? { sceneSpec: a.spec } : {}),
  });
}

/** Vision 산출을 흉내 낸 고정 외모 — 프롬프트 조립에만 쓰이므로 실사진이 필요 없다. */
const FAKE_APPEARANCE = { hair: "soft brown", outfit: "yellow coat", eyes: "round" };

test("48권 480쪽 전부 — 옛 인라인 조립과 새 모듈의 프롬프트가 바이트 동일", () => {
  let compared = 0;
  const diffs: string[] = [];
  for (const spec of REVIEW_BOOKS) {
    const book = buildReviewBook(spec);
    const helper = book.helper ? { name: book.helper.name, appearance: FAKE_APPEARANCE } : null;
    const helpee = book.helpee ? { name: book.helpee.name, appearance: FAKE_APPEARANCE } : null;
    const legacy = legacyPieces(spec.key, spec.hero, spec.world, spec.styleIdx, FAKE_APPEARANCE);
    const character = buildBookCharacter(spec.key, spec.hero, spec.world);
    const storyBible = buildBookStoryBible(spec.hero, spec.world, spec.styleIdx, FAKE_APPEARANCE);
    assert.deepEqual(character, legacy.character, `${spec.key} character`);
    assert.deepEqual(storyBible, legacy.storyBible, `${spec.key} storyBible`);
    for (const page of book.pages) {
      const a = legacyPrompt({
        character: legacy.character, page: page.page, spec: page.sceneSpec,
        storyBible: legacy.storyBible, theme: spec.theme,
        helperChar: book.helper, helpeeChar: book.helpee, helper, helpee,
      });
      const b = buildBookPagePrompt({
        character, page: page.page, spec: page.sceneSpec, storyBible,
        theme: spec.theme, helper, helpee,
      }).prompt;
      compared++;
      if (a !== b) diffs.push(`${spec.key} p${page.page}`);
    }
  }
  assert.deepEqual(diffs, [], `프롬프트가 갈린 쪽 ${diffs.length}개`);
  assert.equal(compared, 480);
});

test("조연 참조는 sceneSpec.cast만 근거로 붙는다 — cast에 없으면 안 붙인다", () => {
  const spec = REVIEW_BOOKS[0];
  const book = buildReviewBook(spec);
  const withCast = book.pages.find((p) => (p.sceneSpec?.cast?.length ?? 0) > 0);
  assert.ok(withCast, "cast가 실린 쪽이 하나도 없다 — 표본이 잘못됐다");
  const r = buildBookPagePrompt({
    character: buildBookCharacter(spec.key, spec.hero, spec.world),
    page: withCast.page, spec: { ...withCast.sceneSpec!, cast: [] },
    storyBible: buildBookStoryBible(spec.hero, spec.world, spec.styleIdx, FAKE_APPEARANCE),
    theme: spec.theme,
    helper: { name: "테스트조력자", appearance: FAKE_APPEARANCE },
    helpee: { name: "테스트조연", appearance: FAKE_APPEARANCE },
  });
  assert.equal(r.needHelper, false);
  assert.equal(r.needHelpee, false);
});
