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

/**
 * [T3 2026-07-30] 카드 일러스트 로드 실패 재시도 판정 (순수).
 *
 * 왜: 프로덕션 실측으로 카드 데이터·그림 파일·id 배선·서빙이 전부 무결함을 확인했는데도
 * "그림 없는 힌트"가 보고됐다 — 원인은 img 로드가 한 번 실패하면(모바일 순단) 재시도 없이
 * 영구 글리프로 떨어지는 렌더 코드. 일시 실패는 점증 지연 재시도로 흡수하고,
 * 소진 후에만 글리프를 확정한다(글리프 폴백 자체는 "절대 깨지지 않음" 계약 그대로).
 *
 * @param failCount 지금까지의 로드 실패 횟수 (0 = 첫 실패 직후)
 * @returns 다음 재시도까지 지연(ms), null = 재시도 소진(글리프 확정)
 */
export const CARD_IMG_MAX_RETRIES = 2;
export function nextImgRetryDelayMs(failCount: number): number | null {
  return failCount < CARD_IMG_MAX_RETRIES ? (failCount + 1) * 1_500 : null;
}
