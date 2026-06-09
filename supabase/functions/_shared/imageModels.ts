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
 * PRO(Nano Banana Pro) — 원래 빠르고 portrait 품질이 좋았음. fallback은 stable BANANA.
 * (BANANA로 바꿨다가 생성이 45s+ 끌다 fallback도 같은 BANANA라 90s 후 타임아웃 500 발생 →
 *  PRO로 복귀. PRO 일시적 503은 BANANA fallback이 받아줌. maxRetries:0이라 빠른 fallback.)
 */
export const CHARACTER_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.PRO;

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
