import type { TalkBook } from "../../lib/talk/talkTypes.ts";

/**
 * 우정 — 8권. 저작 규칙 = 스펙 §3.2~3.5 + §13.4(밀리 ①은 두 줄 · 질문은 쉬운 마음말) +
 * §13.5 규칙 C(소원은 그림에서 가리킬 수 있는 것을 묻는다). 게이트 = `npm run talk-content`.
 *
 * 🔴 아직 저작 전이다. 빈 배열이면 이 테마의 책은 런타임에서 종전 낱말놀이 4장으로 폴백한다
 *    (`resolveTalkBook`이 후보를 못 찾는다) — 플래그 ON 전에 48/48을 채워야 하는 이유다.
 */
export const FRIENDSHIP_TALK: readonly TalkBook[] = [];
