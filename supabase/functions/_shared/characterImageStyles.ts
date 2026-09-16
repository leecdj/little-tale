/**
 * 캐릭터 3슬롯 스타일 — generate-character-images / generate-images 프롬프트에서 동일 문자열 사용.
 * (한쪽만 바꾸면 미리보기·본편 화풍이 어긋남)
 *
 * 🔴 **정본은 `src/lib/bookTypes.ts`의 `CHARACTER_VISUAL_STYLE_VARIANTS`다** — 왜 이 문장들이
 *    「character」가 아니라 「every element in the image」로 시작하는지, 어떤 낱말을 넣으면
 *    안 되는지(`/anime|chibi|cel/`·`/crayon|pastel|hand-drawn/`)는 그쪽 머리말에 있다.
 *    한 줄이라도 여기서만 고치면 **초상과 본편 삽화의 화풍이 갈린다.**
 *    `objectShotWiring.test.ts`가 두 벌을 대조한다.
 */
export const CHARACTER_IMAGE_STYLE_VARIANT_HINTS: readonly string[] = [
  `3D rendered CGI picture-book illustration.
Every element in the image is a 3D render — characters, animals, plants, props and background alike: volumetric modeled forms, soft global illumination, gentle depth of field, glossy highlights with white catchlights.
Rounded chubby proportions, smooth skin and fur.
Never a flat drawing, never painted brushwork, never line art.`,

  `2D anime cel-shaded picture-book illustration.
Every element in the image is drawn as 2D anime artwork — characters, animals, plants, props and background alike: clean crisp lineart, flat cel shading with hard-edged shadows, bright saturated colors.
Characters are chibi, super-deformed, with very large sparkly eyes.
Never a 3D render, never soft painterly brushwork, never photographic.`,

  `Crayon pastel children's book illustration.
Every element in the image is drawn in wax crayon — characters, animals, plants, props and background alike: visible soft grain strokes, bold simplified shapes, thick rounded outlines, warm playful palette.
Keep the character design clear and readable, with one dominant accent color.
Never a 3D render, never smooth digital airbrush, never photographic.`,
];

export function clampCharacterStyleVariantIndex(index: unknown): number {
  const n = typeof index === "number" && Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.max(0, Math.min(CHARACTER_IMAGE_STYLE_VARIANT_HINTS.length - 1, n));
}
