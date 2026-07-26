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
    "처음 가는 길은 무섭지요. 그런데 작가님은 무서운 채로 걸어갔어요. 안 무서워서가 아니라, 무서워도 가 보고 싶었으니까요. 그 마음이 이 책이 되었어요.",
  magic:
    "마법은 눈을 감고 “이랬으면 좋겠다” 하고 바랄 때 시작돼요. 작가님이 그렇게 바란 것들이 이 책 안에서 진짜로 일어났어요. 한 장씩 넘겨 보면 다 있어요.",
  friendship:
    "친구랑 놀 때 내 이야기만 하면 재미없지요. 작가님은 친구 이야기도 들어주고, 같이 갈 길을 골랐어요. 그래서 이 책에는 혼자가 아니라 둘이 있어요.",
  family:
    "아무리 신나게 놀아도 저녁이 되면 집이 생각나요. 작가님 이야기도 그랬어요. 멀리 갔다가 다시 돌아왔지요. 그래서 이 책은 읽고 나면 마음이 따뜻해져요.",
  growth:
    "어제는 못 했는데 오늘은 되는 일이 있어요. 너무 작아서 아무도 모르고 지나갈 때가 많은데, 작가님은 그걸 알아챘어요. 이 책은 그걸 알아챈 날의 기록이에요.",
  nature:
    "가만히 있으면 소리가 들려요. 바람 소리, 풀잎 흔들리는 소리. 작가님은 그 소리를 그냥 지나치지 않았어요. 귀 기울인 것들이 여기에 다 담겼어요.",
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
