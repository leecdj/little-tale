import type { TalkBook } from "../../lib/talk/talkTypes.ts";
import { MAGIC_TALK } from "./magic.ts";
import { FAMILY_TALK } from "./family.ts";
import { ADVENTURE_TALK } from "./adventure.ts";
import { FRIENDSHIP_TALK } from "./friendship.ts";
import { GROWTH_TALK } from "./growth.ts";
import { NATURE_TALK } from "./nature.ts";
/**
 * 테마 파일을 여기 모은다 — `resolveTalkBook`·게이트·TTS 씨딩이 전부 이 하나만 읽는다.
 *
 * 🔴 **저작 규칙은 스펙 §13.4~§13.6**(`docs/superpowers/specs/2026-10-01-book-talk-pages-design.md`).
 *    특히 §13.6(편집장 2026-10-06)은 **말투와 첫 질문**이다 — 장면 줄은 「-었대」, 인용이 든
 *    줄은 「외쳤어」, ①의 첫 질문은 가정(「있으면 좋겠어?」)이 아니라 **아이의 경험**
 *    (「~해 본 적 있어?」). 이걸 모르고 손대면 48권이 조용히 옛 틀로 되돌아간다.
 *    고칠 때는 손이 아니라 `scripts/apply_talk_edits.ts`로 — 같은 문장이 여러 권에 있어
 *    전역 치환은 남의 권을 고친다.
 */
export const TALK_BOOKS: readonly TalkBook[] = [
  ...MAGIC_TALK,
  ...FAMILY_TALK,
  ...ADVENTURE_TALK,
  ...FRIENDSHIP_TALK,
  ...GROWTH_TALK,
  ...NATURE_TALK,
];
