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
