/**
 * [게임화 1단계] 그림 선택지 카드 아트 해석 — 스펙 §3.1
 * option.id → /assets/choice-cards/{id}.webp, 폴백 = 테마 글리프 SVG(GameGlyph — Task 2).
 * 이모지는 시각 요소 금지(스펙 §2 2026-07-12) — display 선두 이모지는 라벨에서 strip만.
 * 카드 크롬(배경·테두리·라벨 띠)은 이미지에 굽지 않고 ChoiceCards가 CSS로 렌더.
 */

/** 선두 이모지(변형선택자 FE0F·ZWJ 시퀀스 포함). 없으면 null.
 * ⚠️ 보이지 않는 문자는 반드시 ️·‍ 이스케이프로 (리터럴 붙여넣기 금지 — 유실 위험) */
const LEADING_EMOJI_RE =
  /^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}️?)*)/u;

export function firstEmoji(display: string): string | null {
  const m = display.trim().match(LEADING_EMOJI_RE);
  return m ? m[1] : null;
}

export function stripLeadingEmoji(display: string): string {
  const t = display.trim();
  const e = firstEmoji(t);
  return e ? t.slice(e.length).trim() : t;
}

export type CardArt = { kind: "image"; src: string } | { kind: "glyph" };

export function choiceCardArt(option: { id?: string }): CardArt {
  if (option.id) {
    return { kind: "image", src: `/assets/choice-cards/${option.id}.webp` };
  }
  return { kind: "glyph" };
}
