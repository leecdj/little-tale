/**
 * chatLanguage.ts — **챗이 어느 말로 진행되는가**를 정하는 단 하나의 자리.
 *
 * ## 왜 함수 하나를 따로 두나
 * 이 판정이 두 곳에 있으면 두 곳이 서로 다른 답을 낼 수 있고, 그 결과는 조용하다 —
 * 질문은 한국어인데 카드만 영어인 한 턴이 나가고, 아이는 그게 버그인지 모른다.
 * 그래서 **프런트는 고른 값을 그대로 실어 보내기만 하고**(강등하지 않는다),
 * 강등은 서버의 이 함수 하나가 한다.
 *
 * ## 판정 규칙
 * ① flag OFF → 무조건 `"ko"`. step3에서 English를 골라도 챗은 한국어다(책만 영어).
 * ② 저작이 열린 언어가 아니면 → `"ko"`. 목록 밖 값이 들어와도 화면이 안 깨진다.
 * ③ 그 밖 → 그 언어.
 *
 * ⚠️ **여기 언어를 추가하기 전에 그 언어의 챗 저작이 있어야 한다.** 목록에만 넣으면
 *    `chatI18n` 조회가 전부 빗나가 한국어로 폴백하고, 화면은 "영어로 진행됩니다"라고
 *    말한 뒤 한국어를 낸다 — 못 지킬 약속이 된다.
 */
import { isEnChatEnabled } from "./featureFlags.ts";

type EnvLike = { get(key: string): string | undefined };

/** 챗 저작이 열린 언어. 늘릴 때는 위 ⚠️를 읽을 것. */
export const CHAT_LANGUAGES = ["ko", "en"] as const;
export type ChatLanguage = (typeof CHAT_LANGUAGES)[number];

/** 클라가 보낸 언어 → 이 턴이 실제로 쓸 언어. 판정 불가·미허용·flag OFF면 "ko". */
export function resolveChatLanguage(raw: string | undefined, env?: EnvLike): ChatLanguage {
  if (!isEnChatEnabled(env)) return "ko";
  const v = (raw ?? "").trim().toLowerCase();
  return (CHAT_LANGUAGES as readonly string[]).includes(v) ? (v as ChatLanguage) : "ko";
}
