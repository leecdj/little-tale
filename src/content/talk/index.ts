import type { TalkBook } from "../../lib/talk/talkTypes.ts";
import { MAGIC_TALK } from "./magic.ts";
import { FAMILY_TALK } from "./family.ts";
import { ADVENTURE_TALK } from "./adventure.ts";
import { FRIENDSHIP_TALK } from "./friendship.ts";
import { GROWTH_TALK } from "./growth.ts";
import { NATURE_TALK } from "./nature.ts";
/** 테마 파일을 여기 모은다 — `resolveTalkBook`·게이트·TTS 씨딩이 전부 이 하나만 읽는다. */
export const TALK_BOOKS: readonly TalkBook[] = [
  ...MAGIC_TALK,
  ...FAMILY_TALK,
  ...ADVENTURE_TALK,
  ...FRIENDSHIP_TALK,
  ...GROWTH_TALK,
  ...NATURE_TALK,
];
