/**
 * 캐릭터·시그니처 글리프 레지스트리 — 캐릭터 만들기 1·2단계의 이모지 대체.
 * (DESIGN.md §9 이모지 전면 금지, 2026-07-25 확정)
 *
 * ⚠️ `gameGlyphs.ts`와 **일부러 분리**한다. 그쪽 GLYPH_PATHS는 `confettiShapes.ts`가
 * 파티클 모양으로 그대로 쓰고, `mascotReaction`이 리액션 파티클 풀로 쓴다.
 * 여기 20종(토끼·왕관…)을 거기 합치면 축하 컨페티에 장화가 날아다닌다.
 * 두 레지스트리는 목적이 다르다 — 저쪽은 "파티클", 이쪽은 "선택지 그림".
 *
 * 색은 토큰 그라데이션만(새 hex 금지). viewBox 24 고정.
 */

export type CharacterGlyphName =
  // 주인공 종류 10 — CHARACTER_TYPES.value와 1:1
  | "child" | "rabbit" | "cat" | "dog" | "fox"
  | "bear" | "lion" | "dinosaur" | "fairy" | "wizard"
  // 시그니처 아이템 10 — SIGNATURE_ITEMS 순서와 1:1
  | "ribbon" | "glasses" | "cape" | "hat" | "scarf"
  | "backpack" | "crown" | "wand" | "necklace" | "boots";

export const CHARACTER_GLYPH_NAMES: CharacterGlyphName[] = [
  "child", "rabbit", "cat", "dog", "fox",
  "bear", "lion", "dinosaur", "fairy", "wizard",
  "ribbon", "glasses", "cape", "hat", "scarf",
  "backpack", "crown", "wand", "necklace", "boots",
];

/** 글리프별 그라데이션 [from, to] — CSS 변수명. CharacterGlyph가 hsl(var(…))로 해석 */
export const CHARACTER_GLYPH_GRADIENTS: Record<CharacterGlyphName, [string, string]> = {
  // 주인공 — 따뜻한 계열 위주로 "생명체" 느낌
  child: ["--peach", "--primary"],
  rabbit: ["--lilac", "--sky"],
  cat: ["--peach", "--lilac"],
  dog: ["--primary", "--peach"],
  fox: ["--primary", "--peach"],
  bear: ["--peach", "--primary"],
  lion: ["--peach", "--primary"],
  dinosaur: ["--mint", "--sky"],
  fairy: ["--lilac", "--sky"],
  wizard: ["--lilac", "--primary"],
  // 시그니처 — 사물이라 차가운 계열 섞어 주인공과 톤 분리
  ribbon: ["--peach", "--lilac"],
  glasses: ["--sky", "--lilac"],
  cape: ["--sky", "--lilac"],
  hat: ["--lilac", "--sky"],
  scarf: ["--peach", "--primary"],
  backpack: ["--mint", "--sky"],
  crown: ["--peach", "--primary"],
  wand: ["--lilac", "--sky"],
  necklace: ["--sky", "--lilac"],
  boots: ["--mint", "--sky"],
};

/** 캐릭터 종류 value → 글리프 (BookCreationCard·MyLibrary 공용) */
export function characterGlyphName(type?: string): CharacterGlyphName {
  return (CHARACTER_GLYPH_NAMES as string[]).includes(type ?? "")
    ? (type as CharacterGlyphName)
    : "child";
}
