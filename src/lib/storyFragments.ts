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
