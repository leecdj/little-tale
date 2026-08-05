/**
 * artStyle.ts — 화풍 축의 **판정 규칙**. 순수 함수만 (테스트 동반).
 *
 * 왜 화면이 아니라 여기인가: `experiments.ts`와 같은 이유다. "이 표를 믿어도 되나"는
 * 렌더링이 아니라 **통계 판단**이고, 화면 안에 묻으면 근거를 못 찾는다.
 *
 * 🔴 이 축이 특별한 이유 — 화풍은 **사용자가 고르지 않는다.**
 * `StoryStudio`가 `pickRandomStyleIdx(Math.random())`로 무작위 배정한다
 * (src/pages/StoryStudio.tsx:681). 그래서 이 표는 취향 조사가 아니라 **무작위 배정 실험**이고,
 * 결제율 차이를 화풍 탓으로 돌릴 수 있다. (사용자가 골랐다면 "크레용을 고르는 사람"과
 * "3D를 고르는 사람"이 애초에 다른 사람이라 교란되어 아무것도 못 읽는다.)
 */

/** 화풍 슬롯 → 사람 말. 순서는 `bookTypes.CHARACTER_VISUAL_STYLE_VARIANTS`와 같다. */
export const ART_STYLE_LABEL: Readonly<Record<number, string>> = {
  0: '3D CGI',
  1: '2D 애니',
  2: '크레용',
};

/** 모르는 슬롯도 숫자로 보여준다 — 슬롯이 늘었는데 표가 조용히 비는 것보다 낫다. */
export function artStyleLabel(index: number | null | undefined): string {
  if (index == null) return '미기록';
  return ART_STYLE_LABEL[index] ?? `슬롯 ${index}`;
}

/**
 * 한 화풍이 판정 대상이 되기 위한 최소 권수. 3갈래로 쪼개지므로 각 갈래가 얇으면
 * 비율 차이가 전부 표본 노이즈다.
 */
export const ART_STYLE_MIN_BOOKS_PER_ARM = 30;

/**
 * 전체 결제 하한. 권수가 충분해도 **결제가 몇 건뿐이면** 전환율 비교는 여전히 무의미하다
 * (분자가 0/1/2면 순위가 우연히 뒤집힌다).
 */
export const ART_STYLE_MIN_PAID_TOTAL = 30;

export type ArtStyleReadiness = 'readable' | 'too_few_books' | 'too_few_paid';

export interface ArtStyleSample {
  style_index: number | null;
  books: number;
  paid: number;
}

/**
 * 이 표로 "어느 화풍이 더 팔리나"를 판정해도 되는가.
 *
 * 미기록(style_index=null) 줄은 **판정에서 제외**한다 — 컬럼 도입(2026-08-05) 이전 책이라
 * 배정이 무작위였는지조차 알 수 없다. 다만 커버리지 표시용으로 화면에는 남긴다.
 */
export function artStyleReadiness(rows: readonly ArtStyleSample[]): ArtStyleReadiness {
  const arms = rows.filter((r) => r.style_index != null);
  if (arms.length === 0) return 'too_few_books';
  if (arms.some((r) => r.books < ART_STYLE_MIN_BOOKS_PER_ARM)) return 'too_few_books';
  const paid = arms.reduce((sum, r) => sum + r.paid, 0);
  if (paid < ART_STYLE_MIN_PAID_TOTAL) return 'too_few_paid';
  return 'readable';
}

/**
 * 화풍 컬럼 커버리지(%) — 미기록이 얼마나 섞여 있나.
 * 리셋 직후엔 100%여야 정상이고, 낮으면 배선이 끊긴 것이다.
 */
export function artStyleCoverage(rows: readonly ArtStyleSample[]): number | null {
  const total = rows.reduce((sum, r) => sum + r.books, 0);
  if (total <= 0) return null;
  const tagged = rows.filter((r) => r.style_index != null).reduce((sum, r) => sum + r.books, 0);
  return Math.round((tagged * 1000) / total) / 10;
}
