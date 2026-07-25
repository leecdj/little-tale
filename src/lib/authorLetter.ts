/**
 * 리틀테일이 어린 작가에게 보내는 편지 — 플립북 앞 면지(endpaper) 카피.
 *
 * 왜: 데스크탑에서 책을 펼치면 좌측 절반(약 790×800px)이 순백이었다. 실제 하드커버 책이라면
 * 그 자리는 **면지**이고, 출판사가 가장 공들이는 지면 중 하나다. 비어 있으니 "로딩 실패"로
 * 읽혔고, 하필 **결제를 결정하는 화면**이었다(2026-07-25 미감 감사 P·1).
 *
 * 설계 원칙:
 *  - 받는 사람은 **아이(작가)**, 함께 읽는 사람은 부모. 아이가 알아들을 문장이되 유치하지 않게.
 *  - 테마마다 다른 본문 — "자동 생성된 문구"가 아니라 **이 이야기를 읽고 쓴 편지**로 느껴져야 한다.
 *  - 칭찬이 아니라 **알아봐 주기**. "잘했어요"가 아니라 "네가 한 일이 무엇인지 나는 안다".
 *  - 이름·제목은 런타임 값. 하드코딩 금지.
 *
 * ⚠️ 이 카피는 브랜드 목소리라 **사람 검수가 최종 게이트**다(AI 판정으로 종결 금지).
 */

export type LetterTheme =
  | "adventure" | "magic" | "friendship" | "family" | "growth" | "nature";

export interface AuthorLetter {
  /** "서아 작가님께" */
  greeting: string;
  /** 테마별 본문 — 2문장 */
  body: string;
  /** 공통 맺음 */
  closing: string;
  /** 서명 */
  signature: string;
}

const BODY: Record<LetterTheme, string> = {
  adventure:
    "길을 나서는 건 언제나 조금 무서운 일이에요. 그런데 작가님은 첫 발을 내디뎠고, 그 용기가 이렇게 한 권이 되었어요.",
  magic:
    "마법은 주문에서 오지 않아요. 무언가를 오래 상상하는 마음에서 오지요. 작가님은 오늘 그 마법을 부렸어요.",
  friendship:
    "친구가 된다는 건 서로의 이야기에 자리를 내주는 일이에요. 작가님은 그 자리를 아주 넓게 내주었어요.",
  family:
    "돌아갈 곳이 있다는 건 참 다행한 일이에요. 작가님의 이야기에는 그 길이 또렷하게 그려져 있어요.",
  growth:
    "어제보다 아주 조금 자란 하루가 있어요. 그 작은 차이를 알아보는 눈, 그게 작가의 눈이에요.",
  nature:
    "바람에도 풀잎에도 저마다 할 말이 있대요. 작가님은 그 말을 알아듣고 이야기로 옮겨 적었어요.",
};

const CLOSING = "세상에 하나뿐인 이 책을 오래 아껴 주세요.";
const SIGNATURE = "리틀테일 드림";

/** 알 수 없는 테마는 adventure로 (책은 반드시 면지를 갖는다 — 빈 페이지로 되돌아가지 않는다) */
export function letterThemeOf(theme?: string): LetterTheme {
  return theme && theme in BODY ? (theme as LetterTheme) : "adventure";
}

export function authorLetter(theme: string | undefined, authorName: string): AuthorLetter {
  const who = authorName.trim() || "우리";
  return {
    greeting: `${who} 작가님께`,
    body: BODY[letterThemeOf(theme)],
    closing: CLOSING,
    signature: SIGNATURE,
  };
}
