/**
 * [게임화 1단계] 게임 글리프 레지스트리 (순수 — SVG 렌더는 GameGlyph.tsx)
 * 이모지 시각 요소 대체 (스펙 §2 2026-07-12 프리미엄 결정). 색은 토큰 그라데이션만.
 */

export type GlyphName =
  | "star" | "heart" | "sparkle" | "swirl" // 리액션 파티클
  | "piece" // 이야기 조각 (진행 표시)
  | "compass" | "wand" | "bond" | "home" | "sprout" | "leaf"; // 테마 폴백 아이콘

export const GLYPH_NAMES: GlyphName[] = [
  "star", "heart", "sparkle", "swirl", "piece",
  "compass", "wand", "bond", "home", "sprout", "leaf",
];

/** 글리프별 그라데이션 [from, to] — CSS 변수명 (GameGlyph가 hsl(var(…))로 해석) */
export const GLYPH_GRADIENTS: Record<GlyphName, [string, string]> = {
  star: ["--peach", "--primary"],
  heart: ["--peach", "--primary"],
  sparkle: ["--sky", "--lilac"],
  swirl: ["--lilac", "--sky"],
  piece: ["--primary", "--peach"],
  compass: ["--sky", "--lilac"],
  wand: ["--lilac", "--sky"],
  bond: ["--peach", "--primary"],
  home: ["--peach", "--mint"],
  sprout: ["--mint", "--sky"],
  leaf: ["--mint", "--sky"],
};

const THEME_GLYPH: Record<string, GlyphName> = {
  adventure: "compass",
  magic: "wand",
  friendship: "bond",
  family: "home",
  growth: "sprout",
  nature: "leaf",
};

export function themeGlyphName(theme?: string): GlyphName {
  return THEME_GLYPH[theme ?? ""] ?? "sparkle";
}
