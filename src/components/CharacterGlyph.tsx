/**
 * 캐릭터·시그니처 글리프 SVG — 캐릭터 만들기 1·2단계 이모지 대체 (DESIGN.md §9).
 * 토큰 그라데이션 채움, viewBox 24 실루엣. 새 hex 금지.
 * useId로 인스턴스별 gradient id (같은 글리프 다중 렌더 시 defs 충돌 방지).
 *
 * 작화 원칙 — 40px 안팎에서 읽혀야 한다:
 *  - 정면 실루엣, 굵은 덩어리. 가는 선·작은 디테일 금지.
 *  - 종류끼리 **실루엣만으로** 구분되게(귀 모양·머리 윤곽이 식별 축).
 *  - 라벨과 그림이 반드시 일치(구 🦸=사람 이모지로 "망토"를 표현하던 불일치 제거).
 */
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { CHARACTER_GLYPH_GRADIENTS, type CharacterGlyphName } from "@/lib/characterGlyphs";

/** 얼굴 공통 — 눈 2개(+선택적 입). 카드(배경)색으로 파내 실루엣 위에 뚫린 것처럼 보이게 */
const face = (cx = 12, cy = 12, dx = 2.6, r = 1.05) => (
  <>
    <circle cx={cx - dx} cy={cy} r={r} fill="hsl(var(--card))" />
    <circle cx={cx + dx} cy={cy} r={r} fill="hsl(var(--card))" />
  </>
);

const SHAPES: Record<CharacterGlyphName, (g: string) => ReactNode> = {
  // ── 주인공 종류 ────────────────────────────────────────────────
  child: (g) => (
    <>
      <path d="M5.4 10.5a6.6 6.6 0 0 1 13.2 0v1.2a6.6 6.6 0 0 1-13.2 0z" fill={g} />
      <path d="M4.8 10.2C5.2 5.8 8.2 3.4 12 3.4s6.8 2.4 7.2 6.8c-1.6-1.1-3-2.6-3.8-4.3-1.9 1.9-5.2 3.1-10.6 3.3z" fill={g} />
      {face(12, 11.4)}
    </>
  ),
  rabbit: (g) => (
    <>
      <ellipse cx="9" cy="6.4" rx="1.85" ry="4.6" fill={g} />
      <ellipse cx="15" cy="6.4" rx="1.85" ry="4.6" fill={g} />
      <circle cx="12" cy="15.4" r="5.6" fill={g} />
      {face(12, 14.8)}
    </>
  ),
  cat: (g) => (
    <>
      <path d="M5.6 8.4V3.6l4.3 2.6zM18.4 8.4V3.6l-4.3 2.6z" fill={g} />
      <circle cx="12" cy="13.4" r="6.4" fill={g} />
      {face(12, 12.6)}
      <path d="M2.6 13.2h3.2M2.6 15.4h3.2M18.2 13.2h3.2M18.2 15.4h3.2" stroke={g} strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  dog: (g) => (
    <>
      <path d="M5.6 7.2c-1.9 0-3 1.6-3 3.9 0 2.4 1.2 4.2 3 4.6zM18.4 7.2c1.9 0 3 1.6 3 3.9 0 2.4-1.2 4.2-3 4.6z" fill={g} />
      <circle cx="12" cy="12.6" r="6" fill={g} />
      {face(12, 11.4)}
      <ellipse cx="12" cy="15.6" rx="2" ry="1.5" fill="hsl(var(--card))" />
    </>
  ),
  fox: (g) => (
    <>
      <path d="M4.4 4.2l4.4 3.1-2.6 3.4zM19.6 4.2l-4.4 3.1 2.6 3.4z" fill={g} />
      <path d="M12 21.2C7.6 18.9 4.8 15.2 4.8 11.2c0-2.3 3.2-4 7.2-4s7.2 1.7 7.2 4c0 4-2.8 7.7-7.2 10z" fill={g} />
      {face(12, 12.2, 2.8)}
    </>
  ),
  bear: (g) => (
    <>
      <circle cx="6.6" cy="6.6" r="3.1" fill={g} />
      <circle cx="17.4" cy="6.6" r="3.1" fill={g} />
      <circle cx="12" cy="13.6" r="6.7" fill={g} />
      {face(12, 12.6)}
      <ellipse cx="12" cy="16" rx="2.3" ry="1.7" fill="hsl(var(--card))" />
    </>
  ),
  /* 🔴 [2026-10-15 편집장 «사자 너무 못생겼어»] 종전은 **원 두 개**였다(큰 원 50% + 작은 원 + 얼굴).
     이 파일 머리의 자기 원칙 — «종류끼리 **실루엣만으로** 구분되게» — 를 사자만 어기고 있었다.
     40px 에서 곰(둥근 귀)·고양이(뾰족 귀) 옆에 놓으면 **귀도 갈기도 없는 동그라미**라
     「무슨 동물인지 모를 덩어리」로 읽힌다.
     → 갈기를 12갈래 뾰족한 테두리로 **실루엣에 새긴다**(바깥 9.5 / 안쪽 7.1 — 굵은 덩어리 유지,
       가는 선 없음). 귀 두 개를 갈기 위로 올리고 주둥이를 파서 사자 얼굴을 만든다. */
  lion: (g) => (
    <>
      {/* 갈기 — 좌표는 12갈래 star 로 계산해 박았다(런타임 계산 금지: 글리프는 정적 SVG 다). */}
      <path
        d="M12.00 2.50 L13.84 5.14 L16.75 3.77 L17.02 6.98 L20.23 7.25 L18.86 10.16 L21.50 12.00 L18.86 13.84 L20.23 16.75 L17.02 17.02 L16.75 20.23 L13.84 18.86 L12.00 21.50 L10.16 18.86 L7.25 20.23 L6.98 17.02 L3.77 16.75 L5.14 13.84 L2.50 12.00 L5.14 10.16 L3.77 7.25 L6.98 6.98 L7.25 3.77 L10.16 5.14 Z"
        fill={g}
        opacity=".55"
      />
      <circle cx="8.9" cy="7.7" r="1.85" fill={g} />
      <circle cx="15.1" cy="7.7" r="1.85" fill={g} />
      <circle cx="12" cy="12" r="6.1" fill={g} />
      {face(12, 11)}
      {/* 주둥이 — 코 한 점 + 입 두 갈래. 카드색으로 파내 얼굴 덩어리 위에 뚫린 것처럼. */}
      <circle cx="12" cy="13.5" r="1.0" fill="hsl(var(--card))" />
      <path d="M12 14.3v.9M12 15.2a1.9 1.9 0 0 1-1.9-.9M12 15.2a1.9 1.9 0 0 0 1.9-.9" stroke="hsl(var(--card))" strokeWidth="1" strokeLinecap="round" fill="none" />
    </>
  ),
  dinosaur: (g) => (
    <>
      <path d="M3.2 19.4c0-5.8 3.4-10 8.4-10 4.6 0 8 2.9 8 6.6 0 2-1.2 3.4-3 3.4z" fill={g} />
      <path d="M9.6 9.6l1.5-3.4 1.4 3.1zM13.4 9.6l1.6-2.9 1.2 3.4z" fill={g} />
      <circle cx="16.2" cy="14.4" r="1.15" fill="hsl(var(--card))" />
    </>
  ),
  fairy: (g) => (
    <>
      <path d="M11 11.6C8.6 8.4 5 7.2 2.8 8.8c-1.9 1.4-1.2 4.6 1.4 6.1 2.2 1.2 5 .5 6.8-1.4z" fill={g} opacity=".55" />
      <path d="M13 11.6c2.4-3.2 6-4.4 8.2-2.8 1.9 1.4 1.2 4.6-1.4 6.1-2.2 1.2-5 .5-6.8-1.4z" fill={g} opacity=".55" />
      <circle cx="12" cy="6.4" r="2.9" fill={g} />
      <path d="M10.4 10.2h3.2l1.3 9.4h-5.8z" fill={g} />
    </>
  ),
  wizard: (g) => (
    <>
      <path d="M12 1.6l5.4 9.2H6.6z" fill={g} />
      <rect x="4.8" y="10.4" width="14.4" height="2.5" rx="1.25" fill={g} />
      <path d="M6.8 13.6h10.4c0 4.4-2.3 7.2-5.2 7.2s-5.2-2.8-5.2-7.2z" fill={g} opacity=".68" />
      {face(12, 16.4, 2.3, .95)}
    </>
  ),

  // ── 시그니처 아이템 ────────────────────────────────────────────
  ribbon: (g) => (
    <>
      <path d="M10.4 12L3.6 7.4c-1 2.2-1 6.6 0 9.2z" fill={g} />
      <path d="M13.6 12l6.8-4.6c1 2.2 1 6.6 0 9.2z" fill={g} />
      <circle cx="12" cy="12" r="2.5" fill={g} />
    </>
  ),
  glasses: (g) => (
    <>
      <circle cx="6.6" cy="13" r="4.1" fill="none" stroke={g} strokeWidth="2.1" />
      <circle cx="17.4" cy="13" r="4.1" fill="none" stroke={g} strokeWidth="2.1" />
      <path d="M10.7 12.4h2.6M2.5 10.6l-1.2-2M21.5 10.6l1.2-2" stroke={g} strokeWidth="2.1" strokeLinecap="round" />
    </>
  ),
  cape: (g) => (
    <>
      <path d="M8.4 4.6h7.2l1 2.4-4.6 2-4.6-2z" fill={g} />
      <path d="M7.4 7.6L4 20.4c2.5 1.1 5.2 1.6 8 1.6s5.5-.5 8-1.6L16.6 7.6l-4.6 2z" fill={g} opacity=".72" />
    </>
  ),
  hat: (g) => (
    <>
      <path d="M8 3.4h8v11H8z" fill={g} />
      <rect x="2.6" y="14" width="18.8" height="2.9" rx="1.45" fill={g} />
      <rect x="8" y="10.8" width="8" height="2.6" fill="hsl(var(--card))" opacity=".55" />
    </>
  ),
  scarf: (g) => (
    <>
      <path d="M4.6 8.6c2.4-2 4.9-3 7.4-3s5 1 7.4 3l-1.6 3.6c-1.9-1.6-3.8-2.4-5.8-2.4s-3.9.8-5.8 2.4z" fill={g} />
      <path d="M9 12.4h3.4l-1 8.8H8z" fill={g} opacity=".78" />
      <path d="M13.2 12.4h3.4l1.4 6.6h-3.4z" fill={g} opacity=".6" />
    </>
  ),
  backpack: (g) => (
    <>
      <path d="M9 3.4h6v3.2H9z" fill={g} opacity=".7" />
      <path d="M5.2 10.4c0-2.8 2.4-4.6 6.8-4.6s6.8 1.8 6.8 4.6v7.8a2.4 2.4 0 0 1-2.4 2.4H7.6a2.4 2.4 0 0 1-2.4-2.4z" fill={g} />
      <rect x="8.4" y="12.6" width="7.2" height="3.4" rx="1.2" fill="hsl(var(--card))" opacity=".7" />
    </>
  ),
  crown: (g) => (
    <>
      <path d="M3 7.4l3.9 3.4L12 4.6l5.1 6.2L21 7.4l-1.7 9.4H4.7z" fill={g} />
      <rect x="4.4" y="17.6" width="15.2" height="2.6" rx="1.3" fill={g} opacity=".75" />
    </>
  ),
  wand: (g) => (
    <>
      <path d="M4.6 19.4L13.4 10.6" stroke={g} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16.8 2.4l1.5 3.4 3.4 1.5-3.4 1.5-1.5 3.4-1.5-3.4-3.4-1.5 3.4-1.5z" fill={g} />
    </>
  ),
  necklace: (g) => (
    <>
      <path d="M5 4.6c0 6.2 3.1 9.6 7 9.6s7-3.4 7-9.6" fill="none" stroke={g} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M12 14.2l3.2 3.4-3.2 4-3.2-4z" fill={g} />
    </>
  ),
  boots: (g) => (
    <>
      <path d="M6.4 3.4h5.2v9.2c0 1.9.9 3.1 2.7 3.7l4.3 1.5c1.1.4 1.6 1.1 1.6 2.2H6.4z" fill={g} />
      <rect x="4.6" y="19.4" width="17" height="2.4" rx="1.2" fill={g} opacity=".75" />
    </>
  ),
};

/** SVG 실루엣 — 일러스트가 없거나 로드 실패했을 때의 폴백. 절대 깨지지 않는 하한선. */
const GlyphSvg = ({ name, className }: { name: CharacterGlyphName; className?: string }) => {
  const id = useId();
  const [from, to] = CHARACTER_GLYPH_GRADIENTS[name];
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

/**
 * 일러스트(생성 에셋) 우선, 실패 시 SVG 글리프 폴백.
 * 에셋은 `public/assets/character-art/{name}.webp` (투명 배경) —
 * scripts/gen_character_art.mjs + scripts/cutout_chromakey.py로 생성.
 * 폴백을 남기는 이유: 에셋 누락·CDN 실패에도 캐릭터 만들기 화면이 비지 않게(ChoiceCards와 동일 원칙).
 */
export const CharacterGlyph = ({
  name,
  className,
}: {
  name: CharacterGlyphName;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <GlyphSvg name={name} className={className} />;
  return (
    <img
      src={`/assets/character-art/${name}.webp`}
      alt=""
      aria-hidden
      className={className}
      onError={() => setFailed(true)}
    />
  );
};
