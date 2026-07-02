/**
 * 아크 앵커 단일 소스 (순수). 현 코드가 클라이맥스를 p14(arc5 tension)·p15-17(abilityArc)로
 * 3중 분열 → "클라이맥스 없음"의 숨은 원인. STORY_GEN_V2 outline 배치·검증이 **전부 이 상수 참조**해
 * 재분열 방지. p15 = 그림책 3막의 75% 지점(연구) + abilityArc mastery 정합.
 */
export type StructLevel = "sprout" | "strong";

export const INCITING_PAGE = 4;    // 인사이팅 인시던트 (p3-4)
export const DARKEST_PAGE = 12;    // 가장 어두운 순간
export const CLIMAX_PAGE = 15;     // 클라이맥스 (75% 지점)
export const CIRCLE_BACK_PAGE = 19; // 첫 페이지 되울림 결말

/**
 * 클라이맥스 검증 허용 범위. 새싹은 절정을 넓게 음미(14-16), 튼튼은 p15 고정.
 * (그림책 연구: Sprout climax는 여러 페이지 길게.)
 */
export function climaxRange(level: StructLevel): [number, number] {
  return level === "sprout" ? [14, 16] : [15, 15];
}

import type { PageRole } from "../types.ts";

/**
 * 페이지별 dramatic 역할을 **결정론적으로** 배정 (LLM 의존 X → checkPageRole 과발동 방지).
 * 20p는 앵커(inciting4/darkest12/climax15/circleBack19)에 고정, 그 외는 비율 배분.
 * climax는 정확히 1페이지 → 재분열(arc5 p14 vs abilityArc p15-17) 종결.
 */
export function assignPageRoles(count = 20): PageRole[] {
  const climaxP = count === 20 ? CLIMAX_PAGE : Math.max(2, Math.round(count * 0.75));
  const darkestP = count === 20 ? DARKEST_PAGE : Math.max(2, Math.round(count * 0.6));
  const incitingP = count === 20 ? INCITING_PAGE : Math.max(2, Math.round(count * 0.2));
  const circleP = count === 20 ? CIRCLE_BACK_PAGE : Math.max(2, count - 1);
  const roles: PageRole[] = [];
  for (let p = 1; p <= count; p++) {
    let role: PageRole;
    if (p === count) role = "coda";
    else if (p === climaxP) role = "climax";
    else if (p === darkestP) role = "darkest";
    else if (p === incitingP) role = "inciting";
    else if (p === circleP) role = "resolution";
    else if (p < incitingP) role = "exposition";
    else if (p < darkestP) role = p < (incitingP + darkestP) / 2 ? "rising" : "attempt";
    else if (p < climaxP) role = "setback";
    else role = p >= circleP ? "resolution" : "falling";
    roles.push(role);
  }
  return roles;
}
