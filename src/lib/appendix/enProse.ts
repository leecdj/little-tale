import {
  introProseFor,
  playProseFor,
  bookBodyProseFor,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.en.ts";

/**
 * enProse.ts — **배포되는 영어 산문 전문**을 한 곳에서 준다.
 *
 * ## 왜 이 파일이 따로 있나
 * 부록 낱말이 «그 책에 실제로 있는가»를 재는 자가 여럿이다(게이트 스크립트 · 테스트 ·
 * 시연 산출기). 각자 산문을 조립하면 **조립 방식이 갈리는 순간 서로 다른 답을 낸다.**
 * 실제로 그랬다: 2026-09-05 검수에서 p2(`playProseFor`)를 빠뜨린 조립이 쓰였고,
 * 그 쪽에만 나오는 낱말이 «그 책에 없음»으로 잡혔다. 조립을 한 곳에 못박는다.
 *
 * ⚠️ **테스트 파일에 두지 않는다.** `*.test.ts`에서 export하면 그것을 import하는 스크립트가
 *    `node:test`를 등록해 테스트를 부작용으로 돌린다.
 *
 * ⚠️ **후보 JSON(`docs/content/book-prose-candidates/en/`)이 아니다.** 런타임(`PreviewStory`)이
 *    읽는 것은 배포본이고, 후보는 growth·magic·nature가 10장짜리만 있어 15장 자로 재면
 *    그 테마 전체가 «죽음»으로 잡힌다.
 */

/**
 * 그 (테마·배경·분기) 책의 영어 본문 **전문** — p1 + p2 + p3~ 전부를 이어 붙인다.
 *
 * `bg`(배경 이름)를 받는 이유: `introProseFor`·`playProseFor`가 배경 이름으로 시드를
 * 되찾는다(`seedOfBackground`). `seed`는 `bookBodyProseFor`가 직접 쓴다.
 *
 * 미저작 경로면 `null` — 호출부가 그 경로를 건너뛴다.
 */
export function enLiveProse(
  theme: string,
  bg: string,
  seed: number,
  branch: 0 | 1,
): string | null {
  const body = bookBodyProseFor(theme, seed, branch);
  if (!body) return null;
  return [
    introProseFor(theme, bg, branch) ?? "",
    playProseFor(theme, bg, branch) ?? "",
    ...body,
  ].join(" ");
}
