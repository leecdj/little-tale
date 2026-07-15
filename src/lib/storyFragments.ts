/**
 * [게임화 1단계] 이야기 조각 5개 진행 상태 — 스펙 §3.5 (별 10개 → 조각 5개)
 * scene = ceil(q/2). currentQuestion은 답변 후 다음 질문 도착 시 증가하므로
 * q3 진입 시점에 1번 조각이 done — 인터스티셜 연출과 타이밍 일치.
 */

export type FragmentState = "done" | "current" | "upcoming";

export const TOTAL_FRAGMENTS = 5;

export function fragmentStates(currentQuestion: number): FragmentState[] {
  const currentScene = Math.min(TOTAL_FRAGMENTS, Math.max(1, Math.ceil(currentQuestion / 2)));
  return Array.from({ length: TOTAL_FRAGMENTS }, (_, i) => {
    const scene = i + 1;
    if (scene < currentScene) return "done";
    if (scene === currentScene) return "current";
    return "upcoming";
  });
}

/**
 * 방금 완성한 장면(sceneIndex 1~5)이 채우는 조각의 **0-기반 슬롯 인덱스**.
 * fly-to 조각이 헤더 트래커의 어느 슬롯에 '박히는지'의 대상 = sceneIndex-1 (0~4로 클램프).
 * MascotReaction이 이 인덱스로 `[data-story-fragment]` 슬롯을 찾아 실제 화면 좌표를 측정한다.
 */
export function fragmentTargetIndex(sceneIndex: number): number {
  return Math.min(TOTAL_FRAGMENTS - 1, Math.max(0, sceneIndex - 1));
}
