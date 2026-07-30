/**
 * 미리보기 생성 진행률 — 실단계 체크포인트가 진실, 크롤은 구간 내 보간만.
 *
 * 파이프라인(runPreviewSamplePipeline)은 실제 단계를 (label, progress)로 보고한다:
 *   45 = 이야기 합성 시작 · 55 = 이미지 생성 시작 · 95 = 완료 직전.
 * 구 구현은 이 progress를 **버리고** 20→90 자유 크롤을 돌렸다 — 탭 시점에 이미지가
 * 절반 그려져 있어도 20%부터 다시 기어갔고(선생성 무시), 텍스트 단계에서 80%를
 * 주장하기도 했다(실단계와 무관). 이 모듈이 그 거짓을 없앤다:
 *   - 실단계 progress는 **바닥**(즉시 점프 — 절대 실제보다 뒤처져 표시하지 않음)
 *   - 크롤은 **현 구간의 천장까지만**(다음 실단계를 앞질러 주장하지 않음)
 *   - 이미지 콜은 스트리밍 신호가 없으므로 구간 안 보간은 합성이 불가피 — 대신
 *     구간 밖을 말하지 않는 것으로 정직을 지킨다(기존 "상한 90" 장치의 일반화).
 */

export const PREVIEW_PROGRESS_START = 20;

/** 실단계 기준 현 구간의 천장 — 다음 실단계 체크포인트를 앞지르지 않는 값. */
export function previewSegmentCeil(real: number): number {
  if (real >= 95) return 95; // 완료 보고 후 — finishPreviewCard(100) 전 대기
  if (real >= 55) return 90; // 이미지 구간 — 완료(95) 신호 전 상한
  if (real >= 45) return 54; // 이야기 합성 구간 — 이미지 시작(55) 전을 앞지르지 않음
  return 40; //                착수 전(초상 대기 등) — 첫 실단계(45) 전을 앞지르지 않음
}

/** 표시 시작값 — 선생성이 이미 진행돼 있으면 그 지점에서 시작한다(20%로 되감지 않음). */
export function initialPreviewProgress(real: number): number {
  return Math.max(PREVIEW_PROGRESS_START, Math.min(95, real));
}

/**
 * 틱당 다음 표시값. 단조 증가(퇴행 없음) — 실단계가 바닥을 끌어올리고,
 * 크롤(step)은 구간 천장에서 멈춰 다음 실단계 신호를 기다린다.
 */
export function nextPreviewProgress(prev: number, real: number, step = 3): number {
  const floor = Math.max(prev, initialPreviewProgress(real));
  const ceil = Math.max(previewSegmentCeil(real), floor); // 천장 도달 후엔 대기(퇴행 금지)
  return Math.min(floor + step, ceil);
}
