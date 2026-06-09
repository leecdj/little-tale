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
 * stable GA 모델 `gemini-2.5-flash-image`(BANANA) — 작동하는 레퍼런스 프로젝트(refeel-api)가
 * 쓰는 것과 동일. preview 모델(gemini-3-pro/3.1-flash)은 과부하 503·45s 타임아웃 잦아 제거.
 */
export const CHARACTER_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.BANANA;

/**
 * 본편 페이지 / 커버 / 미리보기용 model (Primary).
 * 캐릭터와 동일하게 stable GA `gemini-2.5-flash-image`. preview(BANANA_2) 제거 — 503/지연 원인.
 */
export const PAGE_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.BANANA;

/**
 * Fallback model (모든 곳에서 공통).
 */
export const FALLBACK_MODEL: ImageModel = IMAGE_MODELS.BANANA;
