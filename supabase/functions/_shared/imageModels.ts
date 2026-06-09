/**
 * Image generation model configurations.
 * 시나리오 Y (캐릭터 Pro + 본편 Banana 2 + Banana Fallback).
 */

export const IMAGE_MODELS = {
  PRO: "gemini-3-pro-image-preview",        // Nano Banana Pro — 최고 품질
  BANANA_2: "gemini-3.1-flash-image-preview", // Nano Banana 2 — Pro-level + Flash speed
  BANANA: "gemini-2.5-flash-image",          // Nano Banana — Stable fallback
} as const;

export type ImageModel = typeof IMAGE_MODELS[keyof typeof IMAGE_MODELS];

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * 모델 endpoint URL 생성.
 */
export function getImageModelUrl(model: ImageModel): string {
  return `${GEMINI_BASE_URL}/${model}:generateContent`;
}

/**
 * 캐릭터 portrait용 model (Primary).
 * 전략: 캐릭터(3샘플 + 앵커)는 "고르기용 + 디자인 참조"라 비용·속도·안정성 우선.
 * stable GA 모델(BANANA)로 — PRO(preview)는 비싸고 느리고 503 잦아 결제 유저를 막던 원인.
 * 일관성은 참조이미지+character lock에서 나오므로 앵커 모델을 낮춰도 20p 일관성 유지됨.
 */
export const CHARACTER_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.BANANA;

/**
 * 본편 페이지 / 커버 / 미리보기용 model (Primary).
 * 전략: 페이지 20장은 고객이 보관하는 최종 결과물이라 품질 우선 — BANANA_2(Nano Banana 2,
 * Pro급 품질 + Flash 속도). preview라 503 가능하나 fetchWithRetry maxRetries로 자동 극복.
 */
export const PAGE_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.BANANA_2;

/**
 * Fallback model (모든 곳에서 공통).
 */
export const FALLBACK_MODEL: ImageModel = IMAGE_MODELS.BANANA;
