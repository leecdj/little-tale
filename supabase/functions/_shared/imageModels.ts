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
 */
export const CHARACTER_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.PRO;

/**
 * 본편 페이지 / 커버 / 미리보기용 model (Primary).
 */
// 페이지/커버: 안정성 우선 — 런칭용으로 stable GA 모델(BANANA) 사용.
// (일관성은 참조 portrait + character lock에서 나오므로 모델 다운그레이드해도 유지됨.
//  preview 모델 BANANA_2는 503 잦음 → 결제 유저 막힘 방지 위해 stable로 교체.)
export const PAGE_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.BANANA;

/**
 * Fallback model (모든 곳에서 공통).
 */
export const FALLBACK_MODEL: ImageModel = IMAGE_MODELS.BANANA;
