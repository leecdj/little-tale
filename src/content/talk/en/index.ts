import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
import { MAGIC_TALK_EN } from "./magic.ts";
import { FAMILY_TALK_EN } from "./family.ts";
import { ADVENTURE_TALK_EN } from "./adventure.ts";
import { FRIENDSHIP_TALK_EN } from "./friendship.ts";
import { GROWTH_TALK_EN } from "./growth.ts";
import { NATURE_TALK_EN } from "./nature.ts";
/**
 * 영어 속마음 질문 — `resolveTalkBook(args, TALK_BOOKS_EN)`이 이 하나만 읽는다.
 *
 * 🔴 **한국어와 같은 `TalkBook` 모양이다.** 모양을 나누지 않은 이유는 뒤장 기하(리프 수·플립
 *    인덱스·쪽 번호)가 **언어와 무관**하기 때문이다 — 모양이 갈리면 그 기하가 두 벌이 된다.
 *    갈리는 것은 **문장 규칙**뿐이고, 그것은 게이트(`check_talk_content.ts`의 `lang`)가 가른다.
 *
 * 🔴 **영어 렌더는 48/48권이 되기 전에는 켜지 않는다.** 한국어 때와 같은 선행조건이다
 *    (`docs/BACKLOG.md` · 스펙 §12): 결제 문구는 언어를 안 보고 「속마음 질문 2장」을 약속하는데,
 *    저작 안 된 권은 `resolveTalkBook`이 null을 내 **조용히 낱말놀이 4장**을 받는다. 지금은
 *    마법 8권만 있으므로 `PreviewStory`의 영어 분기는 **닫혀 있다**(`bookLang !== "ko"` 그대로).
 *    여는 조건 = `npm run talk-content-en`이 `48/48권`을 찍는 것.
 */
export const TALK_BOOKS_EN: readonly TalkBook[] = [
  ...MAGIC_TALK_EN,
  ...FAMILY_TALK_EN,
  ...ADVENTURE_TALK_EN,
  ...FRIENDSHIP_TALK_EN,
  ...GROWTH_TALK_EN,
  ...NATURE_TALK_EN,
];
