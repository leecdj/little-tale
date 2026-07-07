/**
 * imageGenerationConfig.ts — pure helper (no runtime imports).
 * Builds the Gemini `generationConfig` for image generation so aspect ratio
 * is enforced by the API instead of unreliable prompt text.
 * Docs: generationConfig.imageConfig.aspectRatio — "1:1" is square, universally supported.
 */

export interface ImageGenerationConfig {
  responseModalities: string[];
  imageConfig: { aspectRatio: string };
}

/** All storybook page/cover images are 1:1 square (portraits stay 3:4 in generate-character-images). */
export function buildImageGenerationConfig(_type: "page" | "cover"): ImageGenerationConfig {
  // responseModalities: 레퍼런스(refeel-api)와 동일 — 이미지 출력 모드 명시 (hang 방지)
  return { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } };
}
