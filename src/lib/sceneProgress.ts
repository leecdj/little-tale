/**
 * [게임화 1단계] 장면 진행 규칙 — 스펙 §3.4·§3.5
 * SCENES_SPROUT 계약: 10문항 = 5장면×2턴 → 짝수 질문 답변 = 장면 완성.
 */

/** 방금 답한 질문이 장면을 완성했으면 sceneIndex(1~5), 아니면 null */
export function completedSceneIndex(answeredQuestion: number): number | null {
  if (answeredQuestion < 2 || answeredQuestion > 10 || answeredQuestion % 2 !== 0) return null;
  return answeredQuestion / 2;
}

/** 풀스크린 인터스티셜은 피날레(5번째 장면)만 — 중간 장면은 리액션만 (수집음은 2aee8d9에서 제거, 사용자 확정) */
export function postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial" {
  return completedSceneIndex(answeredQuestion) === 5 ? "interstitial" : "reaction";
}

/** 진행 중 장면(1~5) — 무대 배경·플립 키. completedSceneIndex(완성 판정)와 별개. */
export function currentSceneIndex(question: number): number {
  return Math.min(5, Math.max(1, Math.ceil(question / 2)));
}

/** 테마 단위 배경 벽지: /assets/scenes/{theme}.webp — 씬별 파일이 없을 때의 폴백 (ADR-0008) */
export function sceneBgSrc(theme: string): string {
  return `/assets/scenes/${theme || "adventure"}.webp`;
}

/**
 * 씬별 배경 벽지: /assets/scenes/{theme}-{sceneIndex}.webp (ADR-0008 — 2026-07-13 폐기를 재오픈, 2026-07-14 사용자 확정).
 * 원칙: 장소·사물 묘사가 아니라 같은 테마 세계의 **분위기 진행**(아침→출발→어스름→절정→노을)만 —
 * 시드·선택에 따라 이야기 장소가 달라도 어긋나지 않는다. 파일 없으면 StageBackdrop이 테마 1장으로 폴백.
 */
export function sceneBgSrcForScene(theme: string, sceneIndex: number): string {
  const clamped = Math.min(5, Math.max(1, sceneIndex));
  return `/assets/scenes/${theme || "adventure"}-${clamped}.webp`;
}

/** 다음 씬 배경 프리로드 경로 — 전환 순간 팝/공백 방지용. 마지막 씬이면 null. */
export function nextSceneBgSrc(theme: string, sceneIndex: number): string | null {
  if (sceneIndex >= 5) return null;
  return sceneBgSrcForScene(theme, sceneIndex + 1);
}

/**
 * 배경 src 선택 — 씬 파일은 **로드 검증 후에만** 승격 (검증-후-업그레이드).
 * 미검증 상태(초기 렌더·에셋 미제작·프리로드 미완)는 항상 테마 1장 → 씬 에셋 0장인
 * 배포 상태에서 기존 동작(즉시 표시)과 byte-동일하게 유지된다. 404를 <img>에 먼저
 * 물렸다가 폴백하는 "실패 댄스"(플래시·지연 페이드)가 구조적으로 불가능. (리뷰 반영)
 */
export function pickBackdropSrc(
  sceneSrc: string,
  themeSrc: string,
  sceneVerified: boolean,
  themeFailed: boolean,
): string | null {
  if (sceneVerified) return sceneSrc;
  return themeFailed ? null : themeSrc;
}

const ORDINALS = ["첫", "두", "세", "네", "다섯"] as const;

export function fragmentMessage(sceneIndex: number): string {
  return `${ORDINALS[sceneIndex - 1]} 번째 이야기 조각을 모았어!`;
}
