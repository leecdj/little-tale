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
