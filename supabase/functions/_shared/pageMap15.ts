/**
 * pageMap15.ts — 옛 20장 표 → 15장 단일 매핑 (2026-08-04 전환).
 *
 * ## 왜 한 곳인가
 * 20장 시절 데이터가 **페이지 번호를 키로** 여러 군데 흩어져 있다 — 비트·씬 컬럼·긴장도·
 * 감정·helpee 등장 쪽. 각자 따로 접으면 새 p8의 배경과 새 p8의 비트가 **서로 다른 옛 쪽**을
 * 가리킨다(실제로 두 벌을 따로 만들었다가 어긋난 것을 발견해 합쳤다).
 *
 * ## 어떻게 골랐나 — 역할 매칭
 * 새 15장 규격의 쪽 역할:
 *   1 무대도착 · 2 놀이 · 3 발견 · 4 곤경 · 5 결심조력자 · 6 이동 · 7 걸림돌 · 8 본무대
 *   9 위기 · 10 착지 · 11 절정 · 12 축하 · 13 회수 · 14 되짚기 · 15 작별
 * 옛 20비트에서 같은 일을 하던 쪽을 짝지었다. 버려지는 옛 쪽(조력자등장·전진·위기외침·
 * 위기넘김·절정직전)은 새 규격이 이웃 쪽에 합쳐 놓은 것들이다.
 *
 * ## 새 p10(착지)이 옛 13인 이유 — 계약이 무대를 이긴다
 * 옛 13(착지·동료활약)과 14(위기넘김)는 뜻이 거의 같아 둘 다 후보였다. 14를 쓰면 48경로
 * **무대 손실 0**이 되지만(모험 s0B의 4번째 무대가 옛 p14 한 쪽에만 있다), 13에는
 * **아이가 고른 도구(sol1.item)** 가 실려 있다 — mustInclude 커버리지 계약
 * (background p1 · goal p5 · helper p7 · item p13)이 여기서 끊긴다.
 * "아이가 공동 저자"가 배경 하나보다 우선이라 13을 고른다. 대가로 모험 s0B의 무대가
 * 5 → 4로 준다(나머지 47경로는 손실 0).
 */

/** 새 n쪽(1-based)이 쓰는 옛 쪽 번호. */
export const PAGE_15_FROM_20: readonly number[] = [1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 16, 17, 18, 19, 20];

/** 새 페이지 수 — 배열 길이가 곧 계약이다. */
export const PAGE_COUNT_15 = PAGE_15_FROM_20.length;

/** 15쪽 각각이 맡은 일 (위 주석의 역할 목록과 같은 것 — 저작 워크북이 쪽마다 이 이름을 보여준다).
 *  문서 주석만으로는 코드가 읽을 수 없어 상수로 둔다. 순서를 바꾸면 위 매핑도 함께 바꿔야 한다. */
export const PAGE_15_ROLES: readonly string[] = [
  "무대 도착", "놀이", "발견", "곤경", "결심·조력자", "이동", "걸림돌", "본무대",
  "위기", "착지", "절정", "축하", "회수", "되짚기", "작별",
];

/** 새 n쪽 → 옛 쪽. 범위 밖이면 그대로 돌려준다. */
export function legacyPageOf(page15: number): number {
  return PAGE_15_FROM_20[page15 - 1] ?? page15;
}

/**
 * 옛 쪽 → 새 쪽. 버려진 옛 쪽은 **가장 가까운 남은 쪽**으로 붙인다.
 * helpee 등장 쪽처럼 "그 인물이 나오는 자리" 목록에 쓴다 — 사라지게 두면 조연이 책에서 증발한다.
 */
export function newPageOf(legacyPage: number): number {
  let best = 1, bestGap = Infinity;
  for (let i = 0; i < PAGE_15_FROM_20.length; i++) {
    const gap = Math.abs(PAGE_15_FROM_20[i] - legacyPage);
    if (gap < bestGap) { bestGap = gap; best = i + 1; }
  }
  return best;
}

/** 옛 쪽 목록 → 새 쪽 목록(중복 제거·오름차순). */
export function remapPages(legacyPages: readonly number[]): number[] {
  return [...new Set(legacyPages.map(newPageOf))].sort((a, b) => a - b);
}
