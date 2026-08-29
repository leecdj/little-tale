/**
 * pageMap10.ts — 15장 → 10장 접기표 (ADR-0047 · Phase 2).
 *
 * ## 왜 `pageMap15.ts` 옆에 따로 사는가 — 두 벌 병존 (편집장 결정 1-A, 2026-08-30)
 * 전환 전략은 «15장 표를 지우고 10장으로 갈아끼우기»가 아니라 **«10장 벌을 옆에 잠들려 두고
 * 상수가 고르게 하기»** 다. 상수(`STORYBOOK_PAGE_COUNT`)가 15인 동안 이 파일은 **런타임에서
 * 아무도 안 읽는다** — 그래서 조각조각 안전하게 머지되고, 컷오버는 상수 한 줄이 된다.
 *
 * 🔴 **그 대가로 «15장 벌만 고치고 10장 벌을 잊는» 사고가 열린다.** 그래서 이 파일의 모든 표는
 *    `pageMap10.test.ts`가 **소비하며 검증한다** — 런타임 소비처가 0인 동안 테스트가 소비처다.
 *    가드 없이 표만 늘리면 이 전략은 성립하지 않는다.
 *
 * ## 골격 (편집장 확정 · family-s0A 파일럿 v2)
 * 옛 15장에서 다섯 쪽이 이웃에 흡수된다 — 1 무대(→새1) · 6 이동(→새5) · 13 회수 **폐지** ·
 * 14 되짚기 · 15 작별(→새10 마무리). 아크 앵커는 곤경 4→3 · 위기 9→7 · 절정 11→9로 당겨지고
 * **회수 앵커는 없어진다**(그 자리가 사라졌으므로).
 */
import { PAGE_15_FROM_20, PAGE_15_ROLES, PAGE_COUNT_15 } from "./pageMap15.ts";

/** 새 n쪽(1-based)이 쓰는 **옛 15장** 쪽 번호. 흡수된 쪽은 목록에 없다. */
export const PAGE_10_FROM_15: readonly number[] = [2, 3, 4, 5, 7, 8, 9, 10, 11, 12];

/** 새 페이지 수 — 배열 길이가 곧 계약이다(`pageMap15`와 같은 규약). */
export const PAGE_COUNT_10 = PAGE_10_FROM_15.length;

/**
 * 10쪽 각각이 맡은 일. `PAGE_15_ROLES`와 같은 용도(워크북·저작 시트가 쪽마다 이 이름을 보여준다).
 * 병합된 쪽은 두 역할을 붙여 적는다 — 저작자가 «이 쪽에 둘 다 들어간다»를 읽어야 하기 때문이다.
 */
export const PAGE_10_ROLES: readonly string[] = [
  "무대+놀이", "발견", "문제", "결심+조력자", "이동+걸림돌",
  "고비", "위기", "해법", "절정", "보상+마무리",
];

/**
 * 새 n쪽 → **옛 20장** 쪽 번호. 두 접기의 합성이다(20→15→10).
 *
 * 왜 손으로 안 적나: 팔레트 원본(beats·helpee 등장 쪽)이 아직 **20장 번호**를 쓴다.
 * `companionBook`이 15장을 만들 때 `PAGE_15_FROM_20`을 쓰는 것과 같은 자리이고,
 * 합성은 기계적이라 손으로 적으면 어긋날 수만 있다. 정합은 테스트가 지킨다.
 */
export const PAGE_10_FROM_20: readonly number[] =
  PAGE_10_FROM_15.map((p15) => PAGE_15_FROM_20[p15 - 1]);

/** 장수별 쪽 역할표. 쪽 «번호»가 아니라 «역할»로 무언가를 짚어야 할 때 쓴다. */
export function pageRolesFor(count: number): readonly string[] {
  if (count === PAGE_COUNT_10) return PAGE_10_ROLES;
  if (count === PAGE_COUNT_15) return PAGE_15_ROLES;
  throw new Error(`pageRolesFor: ${count}장 역할표가 없다 — 장수를 바꿨으면 등록하라(ADR-0047).`);
}

/** 그 역할을 맡은 쪽 번호(1-based). 없으면 0. 예: `pageWithRole(/이동/)` → 15장 6 · 10장 5. */
export function pageWithRole(re: RegExp, count: number): number {
  return pageRolesFor(count).findIndex((r) => re.test(r)) + 1;
}

/**
 * ── 비트 출처표 (ADR-0047 Phase 2) ─────────────────────────────────────────
 * 새 n쪽의 비트를 만들 때 **어느 옛 20장 쪽을 이어 붙이는가**. 팔레트 원본이 20장 번호를 쓴다.
 *
 * 🔴 왜 `PAGE_*_FROM_20` 하나로 안 되나: 접기표는 «주 출처» 하나만 준다. 그런데 병합된 쪽은
 *    **두 쪽 이상의 비트를 담아야** 한다 — 15장도 새 p10(착지)에 옛 13(아이가 고른 **도구**)과
 *    옛 14(**목표**)를 이어 붙였다(하나만 쓰면 아이가 고른 것 중 하나가 책에서 사라진다,
 *    2026-08-04 실측). 그 «이어 붙임»이 예전엔 조립부에 `MERGED_INTO_P10 = 14` 한 줄로
 *    박혀 있어 장수를 따라가지 못했다 — 컷오버해도 본문이 15장 비트로 조립되던 원인이다.
 *
 * 10장의 병합 세 자리는 확정 골격 그대로다: p1 = 무대+놀이(옛20 1+2) ·
 * p5 = 이동+걸림돌(7+8) · p8 = 해법(13+14, **15장과 같은 도구+목표 계약**).
 * p10(보상+마무리)은 축하(17) 하나만 받는다 — 옛 회수·되짚기·작별을 이어 붙이지 않고
 * **마무리 1~2문장을 새로 저작한다**(Phase 3 «마무리 워딩 48건»). 넷을 이으면 한 쪽이 안 읽힌다.
 */
export const BEAT_SOURCES_BY_COUNT: Record<number, readonly (readonly number[])[]> = {
  15: [[1], [2], [3], [4], [5], [7], [8], [10], [11], [13, 14], [16], [17], [18], [19], [20]],
  10: [[1, 2], [3], [4], [5], [7, 8], [10], [11], [13, 14], [16], [17]],
};

export function beatSourcesFor(count: number): readonly (readonly number[])[] {
  const t = BEAT_SOURCES_BY_COUNT[count];
  if (!t) {
    throw new Error(
      `beatSourcesFor: ${count}장 비트 출처표가 없다 — 장수를 바꿨으면 «어느 옛 쪽을 이어 붙일지»를 ` +
      `등록하라. 접기표만으로는 병합된 쪽이 비트를 잃는다(ADR-0047).`,
    );
  }
  return t;
}

/**
 * ── 옛 20장 쪽 → 현행 장수 쪽 (ADR-0047 Phase 2) ────────────────────────────
 * 팔레트가 조연 등장 쪽(`helpee.pages`)·표정 키를 **20장 번호**로 갖고 있어 옮겨야 한다.
 *
 * 🔴 `pageMap15.ts`의 `newPageOf`/`remapPages`는 **15장 전용**이다(내부에서 `PAGE_15_FROM_20`을
 *    직접 읽는다). 조립부가 장수와 무관하게 그걸 부르고 있어, 10장에서는 **조연이 엉뚱한 쪽에
 *    붙는다** — 비트 조립 공백과 같은 기전의 두 번째 자리다(2026-08-30 N=10 예행에서 발견).
 *    버려진 옛 쪽은 «가장 가까운 남은 쪽»에 붙인다 — 안 그러면 조연이 책에서 증발한다.
 */
export function newPageOfFor(legacyPage: number, count: number): number {
  const fold = count === PAGE_COUNT_10 ? PAGE_10_FROM_20
    : count === PAGE_COUNT_15 ? PAGE_15_FROM_20
      : null;
  if (!fold) throw new Error(`newPageOfFor: ${count}장 접기표가 없다(ADR-0047).`);
  let best = 1, bestGap = Infinity;
  for (let i = 0; i < fold.length; i++) {
    const gap = Math.abs(fold[i] - legacyPage);
    if (gap < bestGap) { bestGap = gap; best = i + 1; }
  }
  return best;
}

/** 옛 쪽 목록 → 현행 장수 쪽 목록(중복 제거·오름차순). */
export function remapPagesFor(legacyPages: readonly number[], count: number): number[] {
  return [...new Set(legacyPages.map((p) => newPageOfFor(p, count)))].sort((a, b) => a - b);
}
