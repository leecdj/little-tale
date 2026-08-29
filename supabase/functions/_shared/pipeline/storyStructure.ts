/**
 * 아크 앵커 단일 소스 (순수·15장). 과거 코드가 클라이맥스를 여러 페이지로
 * 3중 분열 → "클라이맥스 없음"의 숨은 원인. STORY_GEN_V2 outline 배치·검증이 **전부 이 상수 참조**해
 * 재분열 방지. p11 = 15장의 75% 지점(연구) + 결정론 저작 절정 페이지와 정합.
 */
export type StructLevel = "sprout" | "strong";

// [감사 P0 2026-08-06] 15장 전환 — 새 규격 역할(4곤경·9위기·11절정·13회수)에 정렬.
// companionBook TENSION 곡선(피크 p11=10)·pageMap15 접기와 동일 규격.
export const INCITING_PAGE = 4;    // 인사이팅 인시던트 (곤경, p3-4)
export const DARKEST_PAGE = 9;     // 가장 어두운 순간 (위기)
export const CLIMAX_PAGE = 11;     // 클라이맥스 (절정)
export const CIRCLE_BACK_PAGE = 13; // 첫 페이지 되울림 (회수)

/**
 * 클라이맥스 검증 허용 범위. 새싹은 절정을 넓게 음미, 튼튼은 절정 쪽 고정.
 * (그림책 연구: Sprout climax는 여러 페이지 길게.)
 *
 * [10장 전환 Phase 2] 값을 **앵커에서 파생**시킨다 — 15장 하드코딩 [10,12]/[11,11]을 그대로
 * 재현하면서(테스트가 강제) 10장에서는 [8,9]/[9,9]가 나온다. 상한을 `count - 1`로 자르는 것이
 * 중요하다: 10장에서 절정+1은 마지막 쪽(보상+마무리)이라 절정 허용범위에 들어가면 안 된다.
 */
export function climaxRange(level: StructLevel, count = STORYBOOK_PAGE_COUNT): [number, number] {
  const climax = anchorsFor(count).climax;
  return level === "sprout"
    ? [climax - 1, Math.min(climax + 1, count - 1)]
    : [climax, climax];
}

import type { PageRole } from "../types.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

/**
 * 장수별 **명시 앵커표**. 여기 없는 장수는 앵커가 «설계되지 않은» 장수다.
 *
 * 🔴 왜 표인가 (10장 전환 Phase 1, ADR-0047): 예전 코드는 `count === 15`가 아니면 곧바로
 *    비율 폴백(0.2/0.6/0.75)으로 넘어갔다. 그래서 장수를 10으로 바꾸면 **아무 소리도 없이**
 *    설계 앵커(곤경3·위기7·절정9) 대신 비율 앵커(2·6·8)가 배정된다 — 틀린 채로 통과한다.
 *    장수 전환은 표에 줄을 **추가하는 일**이어야 하지, 폴백에 기대는 일이면 안 된다.
 */
export const PAGE_ANCHORS: Record<number, { inciting: number; darkest: number; climax: number; circleBack: number | null }> = {
  15: { inciting: INCITING_PAGE, darkest: DARKEST_PAGE, climax: CLIMAX_PAGE, circleBack: CIRCLE_BACK_PAGE },
  // [10장 전환 Phase 2 · ADR-0047] **잠들어 있는 벌** — 상수가 15인 동안 아무도 이 줄을 안 읽는다.
  // 곤경 4→3 · 위기 9→7 · 절정 11→9로 당겨지고, **회수는 앵커가 없다**(`null`):
  // 옛 13(회수)·14(되짚기)·15(작별)가 새 p10 «보상+마무리» 하나로 접혔으므로 되울림 전용 쪽이
  // 사라진 것이다. 접기표는 `pageMap10.ts`, 이 값과의 정합은 pageMap10.test.ts가 지킨다.
  10: { inciting: 3, darkest: 7, climax: 9, circleBack: null },
};

/**
 * 페이지별 dramatic 역할을 **결정론적으로** 배정 (LLM 의존 X → checkPageRole 과발동 방지).
 * 앵커표에 있는 장수는 그 앵커에 고정, 그 외는 **명시적으로 허용해야만** 비율 배분.
 * climax는 정확히 1페이지 → 재분열(과거 arc5·abilityArc가 서로 다른 절정을 가리키던 사고) 종결.
 *
 * @param opts.allowUnanchored 앵커표에 없는 장수를 비율 폴백으로 처리할지. **기본 false = throw.**
 *   켜는 자리는 «장수를 우리가 못 정하는» 호출부 하나뿐이다(chat-summary-titles의 LLM outline 길이).
 *   저작·프롬프트·연출처럼 장수가 우리 계약인 자리에서 켜면 봉인이 무의미해진다.
 */
/**
 * 아크 앵커 세 자리의 이름. 쪽 «번호»가 아니라 «역할»로 표를 키잉하기 위한 것이다.
 *
 * 🔴 왜 필요한가 (10장 전환 Phase 2): 연출표 몇 개가 `{4: …, 9: …, 11: …}`처럼
 *    **앵커 쪽 번호를 리터럴로** 키에 박고 있었다(SCALE·MOMENT·INNER_VISION). 장수를 바꾸면
 *    그 키들이 아무 쪽과도 안 맞아 **조용히 사라진다** — 에러가 아니라 «연출이 안 붙음»이다.
 *    두 벌로 복제하는 대신 앵커에서 파생시키면 드리프트 자체가 불가능해진다.
 */
export type ArcRole = "inciting" | "darkest" | "climax";

/**
 * 그 장수의 아크 앵커. **표에 없으면 던진다** — `assignPageRoles`와 같은 규약이다.
 *
 * 🔴 왜 함수인가: 벌거벗은 `CLIMAX_PAGE`(=11)는 «15장의» 절정이다. 그걸 그대로 읽는 코드는
 *    상수를 10으로 뒤집어도 계속 11을 말한다 — 프롬프트가 없는 쪽을 가리키고, 게이트가
 *    엉뚱한 쪽에서 회수를 요구한다(2026-08-30 N=10 예행에서 8개 소비처가 이 모양이었다).
 *    앵커를 읽어야 하는 자리는 상수가 아니라 이 함수를 쓴다.
 */
export function anchorsFor(count = STORYBOOK_PAGE_COUNT) {
  const a = PAGE_ANCHORS[count];
  if (!a) {
    throw new Error(
      `anchorsFor: ${count}장 앵커가 PAGE_ANCHORS에 없다 — 장수를 바꿨으면 앵커를 «설계해» 등록하라(ADR-0047).`,
    );
  }
  return a;
}

/**
 * 절정 허용 밴드를 프롬프트에 실을 문자열로. 15장 새싹 → `"10-12"` · 10장 → `"8-9"`.
 * 호출부가 `pp.` 접두사를 그대로 들고 있게 두어, 15장에서 산출물이 **byte-동일**하다.
 */
export function climaxBandLabel(count = STORYBOOK_PAGE_COUNT, level: StructLevel = "sprout"): string {
  const [lo, hi] = climaxRange(level, count);
  return lo === hi ? `${lo}` : `${lo}-${hi}`;
}

/** 그 쪽이 아크 앵커 셋 중 하나인가. 아니면 undefined. */
export function arcRoleOfPage(page: number, count = STORYBOOK_PAGE_COUNT): ArcRole | undefined {
  const a = PAGE_ANCHORS[count];
  if (!a) return undefined;
  if (page === a.inciting) return "inciting";
  if (page === a.darkest) return "darkest";
  if (page === a.climax) return "climax";
  return undefined;
}

export function assignPageRoles(count = STORYBOOK_PAGE_COUNT, opts?: { allowUnanchored?: boolean }): PageRole[] {
  const anchors = PAGE_ANCHORS[count];
  if (!anchors && !opts?.allowUnanchored) {
    throw new Error(
      `assignPageRoles: ${count}장 앵커가 PAGE_ANCHORS에 없다 — 장수를 바꿨으면 앵커(곤경·위기·절정·회수)를 ` +
      `표에 명시하라. 비율 폴백은 설계 앵커와 조용히 어긋난다(ADR-0047).`,
    );
  }
  const climaxP = anchors ? anchors.climax : Math.max(2, Math.round(count * 0.75));
  const darkestP = anchors ? anchors.darkest : Math.max(2, Math.round(count * 0.6));
  const incitingP = anchors ? anchors.inciting : Math.max(2, Math.round(count * 0.2));
  // `null` = 되울림 쪽이 없는 골격(10장). 그 골격에서는 "resolution" 역할이 배정되지 않는다 —
  // 마지막 쪽 "coda"가 마무리를 통째로 맡는다. v2Validators는 climax 배치만 보므로 안전하다(실측).
  const circleP = anchors ? anchors.circleBack : Math.max(2, count - 1);
  const roles: PageRole[] = [];
  for (let p = 1; p <= count; p++) {
    let role: PageRole;
    if (p === count) role = "coda";
    else if (p === climaxP) role = "climax";
    else if (p === darkestP) role = "darkest";
    else if (p === incitingP) role = "inciting";
    else if (circleP !== null && p === circleP) role = "resolution";
    else if (p < incitingP) role = "exposition";
    else if (p < darkestP) role = p < (incitingP + darkestP) / 2 ? "rising" : "attempt";
    else if (p < climaxP) role = "setback";
    else role = (circleP !== null && p >= circleP) ? "resolution" : "falling";
    roles.push(role);
  }
  return roles;
}
