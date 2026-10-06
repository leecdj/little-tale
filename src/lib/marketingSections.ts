/**
 * marketingSections.ts — Aside가 올리는 **한 장짜리 현황판 HTML을 탭 셋으로 가른다**. 순수.
 *
 * ## 왜 (편집장 2026-10-07)
 * 「마케팅 부분을 캘린더·할 일 등 3개 탭으로 구분해」. 그 셋은 명세 v2 §1이 말한
 * **오늘 / 캘린더 / 주간 리뷰**와 같다 — 그리고 Aside의 HTML에는 이미 그 이름의 **정적 띠**가
 * 들어 있다(`<div class="tabs">`, 눌리지 않는 장식). 즉 저자도 같은 셋으로 생각하고 썼다.
 *
 * ## 🔴 왜 우리가 자르나 — Aside의 파일을 고칠 수 없다
 * 그 HTML은 하루 1~2번 통째로 새로 올라온다. 거기 손대면 다음 갱신에 덮인다. 우리 쪽에서
 * **받은 문자열을 가르는 것**만이 덮이지 않는 길이다. 10/14 본 구현이 이걸 대체한다.
 *
 * ## 🔴 실패하면 «한 탭에 전부»로 떨어진다(fail-open)
 * 저자가 제목을 바꾸면 분류가 비어 버린다. 그때 빈 탭을 보여주면 「고장났다」로 읽히므로,
 * **제목을 하나도 못 찾으면 통째로 한 덩이**를 돌려준다 — 지금보다 나빠지지 않는다.
 *
 * ## 순수한 이유
 * `node --test` 그물에 들어와야 한다 — 분류가 조용히 틀리면(한 탭이 비면) 화면상 증상이
 * 「아무것도 없다」뿐이라 눈으로 못 잡는다. DOM API는 호출부가 주입한다.
 */

export type MktTabId = 'today' | 'calendar' | 'review';

export const MKT_TABS: readonly { id: MktTabId; label: string }[] = [
  { id: 'today', label: '오늘' },
  { id: 'calendar', label: '캘린더' },
  { id: 'review', label: '주간 리뷰' },
];

/**
 * `<h2>` 제목 → 탭. **앞부분 일치**로 본다 — 제목 뒤에 `<span class="c">`로 부연이 붙는다
 * (예: 「오늘 할 일 <span>위에서부터 순서대로</span>」).
 */
const BY_HEADING: readonly { starts: string; tab: MktTabId }[] = [
  { starts: '오늘 할 일', tab: 'today' },
  { starts: '이번 주', tab: 'today' },
  { starts: '반복 리듬', tab: 'today' },
  { starts: '받은함', tab: 'today' },
  { starts: '테스트 보드', tab: 'review' },   // 「테스트 보드」가 「테스트」보다 먼저 와야 한다
  { starts: '테스트', tab: 'today' },
  { starts: '마케팅 캘린더', tab: 'calendar' },
  { starts: '인스타 피드', tab: 'calendar' },
  { starts: 'T2 메타 광고', tab: 'review' },
  { starts: '주간 리뷰', tab: 'review' },
];

/** 제목 없는 상단 조각(지금 할 일·숫자·매출 바)은 전부 「오늘」이다. */
const TOP_CLASSES: readonly string[] = ['focus', 'nums', 'pace'];

/** 우리가 진짜 탭을 주므로 저자의 **정적 띠와 표지는 뺀다** — 가짜 탭이 둘이면 더 혼란스럽다. */
const DROP_CLASSES: readonly string[] = ['tabs', 'cover'];

export function classifyHeading(text: string): MktTabId | null {
  const t = text.replace(/\s+/g, ' ').trim();
  for (const r of BY_HEADING) if (t.startsWith(r.starts)) return r.tab;
  return null;
}

export function classifyTopClass(cls: string): MktTabId | null {
  return TOP_CLASSES.includes(cls) ? 'today' : null;
}

export function isDropped(cls: string): boolean {
  return DROP_CLASSES.includes(cls);
}

/** 어떤 탭이든 비면 가르기를 포기한다 — 빈 탭은 「고장났다」로 읽힌다. */
export function isUsableSplit(counts: Record<MktTabId, number>): boolean {
  return MKT_TABS.every((t) => counts[t.id] > 0);
}
