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

/** All storybook page/cover images are 1:1 square. 초상은 `PORTRAIT_ASPECT_RATIO`. */
export function buildImageGenerationConfig(_type: "page" | "cover"): ImageGenerationConfig {
  // responseModalities: 레퍼런스(refeel-api)와 동일 — 이미지 출력 모드 명시 (hang 방지)
  return { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } };
}

/**
 * 캐릭터 초상의 화면비 — **이 파일이 유일한 출처다.**
 *
 * ## 왜 상수가 됐나 (2026-08-31 편집장 지적 "위아래가 짤려서 보인다")
 * 초상만 이 파일을 안 쓰고 `generationConfig: { responseModalities: ["IMAGE"] }`로 나갔다.
 * 화면비를 요구한 곳은 프롬프트 **산문 한 줄**("Vertical portrait 1024x1792")뿐이었고,
 * 화면은 화면대로 `aspect-[3/4]`를 하드코딩하고 있었다 — 둘을 묶는 것이 아무것도 없었다.
 *
 * 그 느슨함은 모델이 안 바뀌는 동안만 안전했다. 실측(프로덕션 초상 12장, 생성일 기준):
 *   · ~2026-08-29 05:45 (구 `gemini-2.5-flash-image`) → **1024×1024** (1.000)
 *   · 2026-08-29 22:11~  (현 `gemini-3.1-flash-lite-image`) → **784×1360** (0.576)
 * 어느 쪽도 화면이 선언한 3:4(0.750)가 아니다. 새 모델은 오히려 산문("1024x1792"=0.571)을
 * 충실히 따랐고, 그래서 화면의 `object-cover`가 위아래를 잘라냈다.
 *
 * → 화면비는 산문이 아니라 **API가 강제**하고(이 파일 머리 주석의 원래 취지다),
 *   화면은 같은 상수를 읽는다(`src/lib/portraitAspect.ts`). 한 값이 두 곳을 지배한다.
 *
 * ⚠️ 이미 생성된 초상은 못 고친다 — 바꾸려면 재생성뿐이다. 그래서 화면 쪽은 이 값과 다른
 *    비율이 와도 **얼굴을 자르지 않도록** 따로 방어한다(`faceCrop.ts`는 실제 픽셀을 재고,
 *    `CharacterRevealParcel`은 원본 비율을 존중한다).
 */
export const PORTRAIT_ASPECT_RATIO: ImageAspectRatio = "3:4";

/** 캐릭터 초상용 generationConfig — 페이지와 달리 세로 3:4. */
export function buildPortraitGenerationConfig(): ImageGenerationConfig {
  return { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: PORTRAIT_ASPECT_RATIO } };
}
