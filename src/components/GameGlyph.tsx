/**
 * [게임화 1단계] 게임 글리프 SVG — 이모지 대체 (스펙 §2 2026-07-12)
 * 토큰 색 그라데이션 채움, viewBox 24 라인/실루엣 아이콘. 새 hex 금지.
 * useId로 인스턴스별 gradient id (같은 글리프 다중 렌더 시 defs 충돌 방지).
 */
import { useId } from "react";
import type { ReactNode } from "react";
import { GLYPH_GRADIENTS, GLYPH_PATHS, type GlyphName } from "@/lib/gameGlyphs";

const SHAPES: Record<GlyphName, (g: string) => ReactNode> = {
  star: (g) => (
    <path
      d={GLYPH_PATHS.star}
      fill={g} stroke={g} strokeWidth="1.5" strokeLinejoin="round"
    />
  ),
  heart: (g) => (
    <path
      d={GLYPH_PATHS.heart}
      fill={g}
    />
  ),
  sparkle: (g) => (
    <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill={g} />
  ),
  swirl: (g) => (
    <path
      d="M12 4a8 8 0 1 1-8 8 6 6 0 1 1 6 6 4 4 0 1 1-4-4"
      fill="none" stroke={g} strokeWidth="2.2" strokeLinecap="round"
    />
  ),
  piece: (g) => (
    <path d={GLYPH_PATHS.piece} fill={g} />
  ),
  book: (g) => (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a1.5 1.5 0 0 1 1.5 1.5V20A1.5 1.5 0 0 0 11 18.5H4z" fill={g} opacity=".72" />
      <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13a1.5 1.5 0 0 0-1.5 1.5V20a1.5 1.5 0 0 1 1.5-1.5H20z" fill={g} />
      <path d="M12 5.5V20" stroke="hsl(var(--card))" strokeWidth="1.2" />
    </>
  ),
  compass: (g) => (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke={g} strokeWidth="2" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" fill={g} />
    </>
  ),
  wand: (g) => (
    <>
      <path d="M5 19L14 10" stroke={g} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17.5 2.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill={g} />
    </>
  ),
  bond: (g) => (
    <>
      <path
        d="M9 16.5S3.5 13 3.5 9.2C3.5 7.2 5 6 6.5 6c1 0 2 .5 2.5 1.4C9.5 6.5 10.5 6 11.5 6 13 6 14.5 7.2 14.5 9.2c0 3.8-5.5 7.3-5.5 7.3z"
        fill={g} opacity=".5"
      />
      <path
        d="M15 18.5S9.5 15 9.5 11.2C9.5 9.2 11 8 12.5 8c1 0 2 .5 2.5 1.4C15.5 8.5 16.5 8 17.5 8c1.5 0 3 1.2 3 3.2 0 3.8-5.5 7.3-5.5 7.3z"
        fill={g}
      />
    </>
  ),
  home: (g) => (
    <path
      d="M4 11l8-7 8 7v8.5A1.5 1.5 0 0 1 18.5 21h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19.5z"
      fill={g}
    />
  ),
  sprout: (g) => (
    <>
      <path d="M12 21v-8" stroke={g} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 13C12 9 9 6.5 4.5 6.5 4.5 11 7.5 13 12 13z" fill={g} />
      <path d="M12 11c0-3.2 2.4-5.2 6-5.2 0 3.6-2.4 5.2-6 5.2z" fill={g} opacity=".7" />
    </>
  ),
  note: (g) => (
    <>
      <path d="M10 5.4l9-1.8v3.1l-9 1.8z" fill={g} />
      <path d="M10 5.4v10.2M19 3.6v8.4" stroke={g} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="7.6" cy="16.6" rx="3.1" ry="2.5" fill={g} />
      <ellipse cx="16.6" cy="13.4" rx="2.8" ry="2.3" fill={g} />
    </>
  ),
  leaf: (g) => (
    <>
      <path d="M20 4C10 4 4.5 9.5 4.5 19.5 14.5 19.5 20 14 20 4z" fill={g} />
      <path
        d="M7.5 16.5C10 13.5 13 10.5 16.5 7.5"
        stroke="hsl(var(--card))" strokeWidth="1.4" strokeLinecap="round" fill="none"
      />
    </>
  ),
};

export const GameGlyph = ({ name, className }: { name: GlyphName; className?: string }) => {
  const id = useId();
  const [from, to] = GLYPH_GRADIENTS[name];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(var(${from}))`} />
          <stop offset="1" stopColor={`hsl(var(${to}))`} />
        </linearGradient>
      </defs>
      {SHAPES[name](`url(#${id})`)}
    </svg>
  );
};
