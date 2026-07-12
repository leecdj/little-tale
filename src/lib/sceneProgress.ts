/**
 * [게임화 1단계] 장면 진행 규칙 — 스펙 §3.4·§3.5
 * SCENES_SPROUT 계약: 10문항 = 5장면×2턴 → 짝수 질문 답변 = 장면 완성.
 */

/** 방금 답한 질문이 장면을 완성했으면 sceneIndex(1~5), 아니면 null */
export function completedSceneIndex(answeredQuestion: number): number | null {
  if (answeredQuestion < 2 || answeredQuestion > 10 || answeredQuestion % 2 !== 0) return null;
  return answeredQuestion / 2;
}

/** 풀스크린 인터스티셜은 피날레(5번째 장면)만 — 중간 장면은 리액션+수집음 (실플레이 피드백 2026-07-12) */
export function postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial" {
  return completedSceneIndex(answeredQuestion) === 5 ? "interstitial" : "reaction";
}

/** 진행 중 장면(1~5) — 무대 배경·플립 키. completedSceneIndex(완성 판정)와 별개. */
export function currentSceneIndex(question: number): number {
  return Math.min(5, Math.max(1, Math.ceil(question / 2)));
}

/** 스펙 §5 파일 규약: /assets/scenes/{theme}-{sceneIndex}.webp */
export function sceneBgSrc(theme: string, sceneIndex: number): string {
  return `/assets/scenes/${theme || "adventure"}-${sceneIndex}.webp`;
}

const ORDINALS = ["첫", "두", "세", "네", "다섯"] as const;

export function fragmentMessage(sceneIndex: number): string {
  return `${ORDINALS[sceneIndex - 1]} 번째 이야기 조각을 모았어!`;
}
