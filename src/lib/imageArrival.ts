/**
 * [B] "이 렌더에서 **새로** 삽화가 도착한 페이지"를 고른다 — 순수.
 *
 * 왜 순수 함수인가: 뷰어의 도착 연출은 **상시로 걸면 안 된다.** react-pageflip은 보이지 않는
 * 페이지를 `display:none`으로 두는데 CSS 애니메이션은 렌더되지 않는 요소에서 진행하지 않는다
 * (2026-08-01 브라우저 실측: 그 `<img>`들의 `getAnimations()`가 전부 `[]`, computed opacity가
 * `from`에 멈춤). 상시 클래스는 "도착할 때"가 아니라 **"그 페이지로 넘어갈 때마다"** 재생돼
 * 페이지를 오갈 때마다 그림이 매번 페이드하고 넘김 모션과 겹친다.
 *
 * 그래서 "무엇이 새로 왔나"를 정확히 골라 그 순간에만 클래스를 건다. 판정은 두 가지가 전부이고
 * 둘 다 틀리면 눈에 보이는 사고가 된다:
 * 1. **첫 관측은 도착이 아니다** — 완성본을 책장에서 다시 열면 20장이 이미 있다. 그걸 도착으로
 *    치면 열 때마다 전 페이지가 페이드한다. 그래서 `seen === null`이면 빈 배열이다.
 * 2. **이미 있던 페이지는 도착이 아니다** — 재렌더마다 다시 연출되면 안 된다.
 */
export function pickJustArrivedPages(
  /** 직전 렌더에서 삽화를 갖고 있던 페이지 번호. 이 세션에서 아직 관측 전이면 null(= 기준선) */
  seen: ReadonlySet<number> | null,
  /** 지금 삽화를 갖고 있는 페이지 번호 */
  withImage: ReadonlySet<number>,
): number[] {
  if (seen === null) return [];
  return [...withImage].filter((n) => !seen.has(n)).sort((a, b) => a - b);
}

/** 페이지 목록에서 "삽화를 가진 페이지 번호" 집합을 뽑는다 — 빈 문자열·undefined는 없는 것으로 친다. */
export function pagesWithImage(
  pages: ReadonlyArray<{ number: number; imageUrl?: string }>,
): Set<number> {
  return new Set(pages.filter((p) => !!p.imageUrl).map((p) => p.number));
}
