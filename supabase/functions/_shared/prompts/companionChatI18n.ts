/**
 * companionChatI18n.ts — **생성물이다.** 손으로 고치지 말 것.
 *   저작 = docs/content/chat-i18n/<lang>.json · 생성 = node scripts/gen_chat_i18n.ts
 *
 * 챗이 읽는 문구만 담는다(책 조각은 `companionPaletteI18n.ts`가 따로 맡는다):
 *   카드 = <optionId>.display / .value / .qFrag / .result / .label
 *   버블 = <theme>.episodes.<seed>.<경로>  (에피소드엔 id가 없다)
 *
 * 키가 없으면 `undefined` → 호출부가 **한국어 저작으로 폴백**한다.
 * 그래서 절반만 옮긴 상태에서도 화면이 안 깨진다.
 */
const TABLE: Record<string, Record<string, string>> = {
  "en": {
  },
};

/** 그 언어의 챗 문구. 없으면 undefined → 호출부가 한국어 저작으로 폴백한다. */
export function chatI18n(key: string | undefined, language: string | undefined): string | undefined {
  if (!key || !language || language === "ko") return undefined;
  return TABLE[language]?.[key];
}

/** 그 언어에 실린 키 수 — 커버리지 테스트·진행판이 읽는다. */
export function chatI18nSize(language: string): number {
  return Object.keys(TABLE[language] ?? {}).length;
}
