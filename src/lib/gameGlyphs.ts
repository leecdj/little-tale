/**
 * [게임화 1단계] 게임 글리프 레지스트리 (순수 — SVG 렌더는 GameGlyph.tsx)
 * 이모지 시각 요소 대체 (스펙 §2 2026-07-12 프리미엄 결정). 색은 토큰 그라데이션만.
 */

export type GlyphName =
  | "star" | "heart" | "sparkle" | "swirl" // 리액션 파티클
  | "piece" // 이야기 조각 (진행 표시)
  | "book" // 완성된 책 (피날레 탄생 연출)
  | "compass" | "wand" | "bond" | "home" | "sprout" | "leaf" // 테마 폴백 아이콘
  | "note"; // 리듬 게임 히트 피드백 (이모지 🎵🎶 대체)

export const GLYPH_NAMES: GlyphName[] = [
  "star", "heart", "sparkle", "swirl", "piece", "book",
  "compass", "wand", "bond", "home", "sprout", "leaf",
  "note",
];

/** 컨페티 파티클로도 쓰는 글리프 path 단일소스 — GameGlyph.tsx SHAPES와 공유 */
export const GLYPH_PATHS = {
  star: "M12 2.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z",
  heart:
    "M12 20.5S3.5 15 3.5 8.9C3.5 5.9 5.9 4 8.2 4c1.6 0 3 .8 3.8 2.1C12.8 4.8 14.2 4 15.8 4c2.3 0 4.7 1.9 4.7 4.9C20.5 15 12 20.5 12 20.5z",
  piece: "M6 3h12a1.5 1.5 0 0 1 1.5 1.5V21l-7.5-4-7.5 4V4.5A1.5 1.5 0 0 1 6 3z",
} as const;

/** 글리프별 그라데이션 [from, to] — CSS 변수명 (GameGlyph가 hsl(var(…))로 해석) */
export const GLYPH_GRADIENTS: Record<GlyphName, [string, string]> = {
  star: ["--peach", "--primary"],
  heart: ["--peach", "--primary"],
  sparkle: ["--sky", "--lilac"],
  swirl: ["--lilac", "--sky"],
  piece: ["--primary", "--peach"],
  book: ["--primary", "--peach"],
  compass: ["--sky", "--lilac"],
  wand: ["--lilac", "--sky"],
  bond: ["--peach", "--primary"],
  home: ["--peach", "--mint"],
  sprout: ["--mint", "--sky"],
  leaf: ["--mint", "--sky"],
  note: ["--lilac", "--sky"],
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

/**
 * [S15 · 감사 D-1] 폴백 카드 글리프 — 옵션 인덱스별로 **서로 다른** 글리프.
 * 팔레트 id 없는 카드 2장이 둘 다 themeGlyphName 하나로 그려져, 글 못 읽는 아이에게
 * 선택이 무작위가 됐다. 풀[0]=기존 테마 글리프(비폴백 시절과 시각 연속), 풀[1]=같은
 * 테마 결의 보조 글리프. 신규 에셋 0 — 기존 레지스트리 재사용.
 */
const FALLBACK_GLYPH_POOL: Record<string, [GlyphName, GlyphName]> = {
  adventure: ["compass", "star"],
  magic: ["wand", "sparkle"],
  friendship: ["bond", "heart"],
  family: ["home", "star"],
  growth: ["sprout", "sparkle"],
  nature: ["leaf", "swirl"],
};

export function fallbackGlyphName(theme: string | undefined, index: number): GlyphName {
  const pool = FALLBACK_GLYPH_POOL[theme ?? ""] ?? (["sparkle", "star"] as [GlyphName, GlyphName]);
  return pool[Math.abs(index) % pool.length];
}
