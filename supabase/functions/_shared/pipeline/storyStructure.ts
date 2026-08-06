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
 * 클라이맥스 검증 허용 범위. 새싹은 절정을 넓게 음미(10-12), 튼튼은 p11 고정.
 * (그림책 연구: Sprout climax는 여러 페이지 길게.)
 */
export function climaxRange(level: StructLevel): [number, number] {
  return level === "sprout" ? [10, 12] : [11, 11];
}

import type { PageRole } from "../types.ts";

/**
 * 페이지별 dramatic 역할을 **결정론적으로** 배정 (LLM 의존 X → checkPageRole 과발동 방지).
 * 15p는 앵커(inciting4/darkest9/climax11/circleBack13)에 고정, 그 외는 비율 배분.
 * climax는 정확히 1페이지 → 재분열(과거 arc5·abilityArc가 서로 다른 절정을 가리키던 사고) 종결.
 */
export function assignPageRoles(count = 15): PageRole[] {
  const climaxP = count === 15 ? CLIMAX_PAGE : Math.max(2, Math.round(count * 0.75));
  const darkestP = count === 15 ? DARKEST_PAGE : Math.max(2, Math.round(count * 0.6));
  const incitingP = count === 15 ? INCITING_PAGE : Math.max(2, Math.round(count * 0.2));
  const circleP = count === 15 ? CIRCLE_BACK_PAGE : Math.max(2, count - 1);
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
