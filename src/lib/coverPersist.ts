/**
 * coverPersist.ts — **DB에 저장할 표지 URL을 고르는 단 하나의 규칙.**
 *
 * ## 왜 컴포넌트 밖으로 뺐나 [2026-09-04 · reviewer FAIL]
 * 이 규칙은 `PreviewStory` 안의 클로저였고 **테스트가 0건**이었다. 그래서 표지 쪽을
 * 1 → 3(`COVER_SOURCE_PAGE`)으로 올렸을 때 **화면만 3쪽이 되고 DB에는 1쪽이 저장되는**
 * 회귀가 `npm test` 초록인 채 통과했다 — 결제 직후 새로고침·책장 재열람·공유 링크가
 * 전부 «아이가 결제를 결심할 때 본 표지와 다른 표지»를 보여주는 상태였다.
 *
 * ## 이 함수가 지키는 불변식
 * 저장 지점이 셋이다(결제 전 백업 · 결제 후 sync · 완성 저장). 셋이 각자 쪽을 고르면
 * 한 곳만 어긋나도 **아이가 본 표지와 산 책의 표지가 달라진다** — 2026-08-13에 실제로 났던
 * 사고다(결제 버튼을 누르는 순간 표지가 바뀌었다). 그래서 쪽 선택도 여기서만 한다.
 * ⚠️ 호출부가 `pages[n]?.imageUrl`을 뽑아 넘기는 모양으로 되돌리지 말 것.
 *
 * ⚠️ `http`만 통과시킨다 — 생성 직후 `data:` URL이 row에 실리면 행이 폭증한다.
 */
import { COVER_SOURCE_PAGE } from "./storyConstants.ts";

export interface CoverCandidatePage {
  pageNumber: number;
  imageUrl?: string | null;
}

export function coverUrlForPersist(
  pages: ReadonlyArray<CoverCandidatePage> | null | undefined,
): string | null {
  if (!Array.isArray(pages)) return null;
  const url = pages.find((p) => p?.pageNumber === COVER_SOURCE_PAGE)?.imageUrl;
  return typeof url === "string" && url.startsWith("http") ? url : null;
}
