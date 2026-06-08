/**
 * imageGenerationConfig.ts — pure helper (no runtime imports).
 * Builds the Gemini `generationConfig` for image generation so aspect ratio
 * is enforced by the API instead of unreliable prompt text.
 * Docs: generationConfig.imageConfig.aspectRatio — "3:4" is portrait, universally supported.
 */

export interface ImageGenerationConfig {
  imageConfig: { aspectRatio: string };
}

/** All storybook images are 3:4 portrait (page, cover). */
export function buildImageGenerationConfig(_type: "page" | "cover"): ImageGenerationConfig {
  return { imageConfig: { aspectRatio: "3:4" } };
}
