/**
 * 생성 진행률 — 실단계 체크포인트가 진실, 크롤은 구간 내 보간만.
 *
 * ⚠️ [ADR-0045] 지금 살아 있는 소비처는 **주인공 리빌 편지 하나**이고, 그쪽은 `real = 0`만
 * 넘긴다 — 초상 생성에는 중간 신호가 없기 때문이다. 즉 실제로 도는 것은 "착수 전 구간
 * 크롤(20→40)"뿐이고, 나머지 단계 기계는 **신호 있는 파이프라인이 돌아올 때를 위해** 남겨 둔다
 * (옛 소비처 = 티저 파이프라인, 폐지됨).
 *
 * 옛 파이프라인(runPreviewSamplePipeline)은 실제 단계를 (label, progress)로 보고했다:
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

/**
 * 실단계 체크포인트 — **파이프라인(runPreviewSamplePipeline)의 onStage 호출과 이 모듈이
 * 공유하는 단일 소스.** 양쪽에 따로 적으면 한쪽만 바뀔 때 조용히 어긋난다(P2 한 사실=한 곳).
 */
export const PREVIEW_STAGE = {
  /** 이야기를 한 장면으로 합치는 중 */ TEXT: 45,
  /** 이미지 생성 콜 시작 */ IMAGE: 55,
  /** 파이프라인 완료 직전(표시는 finishPreviewCard가 100으로) */ DONE: 95,
} as const;

/** 실단계 기준 현 구간의 천장 — 다음 실단계 체크포인트를 앞지르지 않는 값. */
export function previewSegmentCeil(real: number): number {
  if (real >= PREVIEW_STAGE.DONE) return PREVIEW_STAGE.DONE; // 완료 보고 후 — 100 전 대기
  if (real >= PREVIEW_STAGE.IMAGE) return 90; // 이미지 구간 — 완료 신호 전 상한
  if (real >= PREVIEW_STAGE.TEXT) return PREVIEW_STAGE.IMAGE - 1; // 이미지 시작을 앞지르지 않음
  return 40; // 착수 전(초상 대기 등) — 첫 실단계를 앞지르지 않음
}

/** 표시 시작값 — 선생성이 이미 진행돼 있으면 그 지점에서 시작한다(20%로 되감지 않음). */
export function initialPreviewProgress(real: number): number {
  return Math.max(PREVIEW_PROGRESS_START, Math.min(PREVIEW_STAGE.DONE, real));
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
