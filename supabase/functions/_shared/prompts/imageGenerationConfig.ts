/**
 * imageGenerationConfig.ts — pure helper (no runtime imports).
 * Builds the Gemini `generationConfig` for image generation so aspect ratio
 * is enforced by the API instead of unreliable prompt text.
 * Docs: generationConfig.imageConfig.aspectRatio — "1:1" is square, universally supported.
 */

/**
 * 이 파이프라인이 쓰는 화면비.
 *
 * ⚠️ **`string`이 아니라 유니온이어야 한다.** 교차 제공자 폴백(`imageCrossProvider.ts`)이
 * 이 값을 받아 자기 API 규격으로 변환하는데, `string`이면 호출부가 강제캐스팅으로 그 방어를
 * 우회하게 된다 — 나중에 화면비가 늘면 **컴파일 에러 없이 폴백만 잘못된 규격**으로 나간다
 * (검수 2026-08-30 지적). 여기서 좁히면 그 순간 타입이 막는다.
 */
export type ImageAspectRatio = "1:1" | "3:4";

export interface ImageGenerationConfig {
  responseModalities: string[];
  imageConfig: { aspectRatio: ImageAspectRatio };
}

/** All storybook page/cover images are 1:1 square (portraits stay 3:4 in generate-character-images). */
export function buildImageGenerationConfig(_type: "page" | "cover"): ImageGenerationConfig {
  // responseModalities: 레퍼런스(refeel-api)와 동일 — 이미지 출력 모드 명시 (hang 방지)
  return { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } };
}
