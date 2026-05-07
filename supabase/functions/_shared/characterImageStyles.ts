/**
 * 캐릭터 3슬롯 스타일 — generate-character-images / generate-images 프롬프트에서 동일 문자열 사용.
 * (한쪽만 바꾸면 미리보기·본편 화풍이 어긋남)
 */
export const CHARACTER_IMAGE_STYLE_VARIANT_HINTS: readonly string[] = [
  `3D cute CGI character.
Soft warm lighting, glossy eyes with white catchlights.
Smooth fur/skin, rounded chubby proportions.`,

  `2D anime chibi character.
Clean lineart, flat cel shading, bright colors.
Very large sparkly eyes, super-deformed proportions.`,

  `Crayon pastel children's book illustration.
Hand-drawn wax crayon texture with visible soft grain strokes.
Bold simplified shapes, thick rounded outlines, warm playful palette.
Keep the character design clear and readable, with one dominant accent color.`,
];

export function clampCharacterStyleVariantIndex(index: unknown): number {
  const n = typeof index === "number" && Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.max(0, Math.min(CHARACTER_IMAGE_STYLE_VARIANT_HINTS.length - 1, n));
}
