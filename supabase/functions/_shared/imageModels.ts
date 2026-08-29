/**
 * Image generation model configurations.
 *
 * 현행 = **LITE 단일 배정 + FLASH 폴백** (2026-08-30 베이크오프).
 *
 * ## 왜 바꿨나
 * 이전 배정(`gemini-2.5-flash-image` 3곳 전부)은 두 가지 문제가 있었다.
 *   ① **2026-10-02 종료 예고.** 그날 이후 이미지 경로가 통째로 멈춘다.
 *   ② **폴백이 자기 자신이었다.** PRIMARY 둘과 FALLBACK이 모두 같은 값이라
 *      한 모델이 죽으면 대체가 없었다 — 폴백 배관이 있는데 실효가 0이었다.
 *
 * ## 왜 LITE인가 (실측 근거)
 * 후보 3종을 같은 프롬프트·같은 참조 초상으로 돌려 비교했다(2026-08-30, 총 50장):
 *
 * | 모델 | 장당 | 초상 | 장면 | 화풍 3종 | 배경 |
 * |---|---|---|---|---|---|
 * | gemini-2.5-flash-image (구) | $0.039 | — | — | — | 자동 |
 * | **gemini-3.1-flash-lite-image** | **$0.0336** | **2.6~3.2s** | **4.3~5.0s** | 통과 | 자동 |
 * | gpt-image-1-mini (medium) | ~$0.023 | 17~19s | 13~15s | 통과 | scenery 필요 |
 * | gemini-3.1-flash-image | $0.067 | ~9s | 12~15s | 통과 | 자동 |
 *
 * LITE는 **구 모델보다 싸고 3배 빠르다.** gpt-image-1-mini가 더 싸지만 초상이
 * 구 모델보다 2배 느려, 미리보기 대기(설계 예산 18~23s)를 아이에게 더 물린다.
 *
 * 배정 전 확인한 것 — 전부 통과:
 *   · 순백 배경 3/3 (프로덕션 GLOBAL_RULES 포함 프롬프트로 실측)
 *   · 6테마 무대 6/6 (실제 `sceneColumnsFor` scenery로 장면 생성)
 *   · 참조 2장 정체 유지 6/6 · 화풍 3종(3D·애니 치비·크레용) 3/3
 *
 * ## 되돌리는 법 (장애 대응 중에도 안전한 순서)
 * **PRIMARY 둘을 `FLASH`로, FALLBACK을 `LITE`로 — 스왑이다.** 셋을 다 `FLASH`로 바꾸면
 * 폴백이 다시 자기 자신이 되어 이 파일이 고친 버그를 되살리고, `imageModels.test.ts`가 막는다.
 * 둘 다 같은 실측을 통과한 모델이라 어느 쪽이 PRIMARY여도 품질 하한은 지켜진다.
 */

export const IMAGE_MODELS = {
  PRO: "gemini-3-pro-image-preview",     // Nano Banana Pro — 최고 품질·최고가. 미배정
  FLASH: "gemini-3.1-flash-image",       // 공식 후속 GA — 폴백. $0.067/장
  LITE: "gemini-3.1-flash-lite-image",   // 현행 Primary — $0.0336/장, 가장 빠름
  /** @deprecated 2026-10-02 종료. 배정 금지 — 남긴 것은 옛 로그·기록 대조용. */
  BANANA: "gemini-2.5-flash-image",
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
 *
 * 초상은 두 번 일한다 — Vision이 여기서 외형을 읽어(`pipeline/characterLock.ts`) 전 페이지
 * 프롬프트에 싣고, 초상 이미지 자체가 참조로 붙는다(절대룰 #8). 즉 **초상이 흐리면 본문
 * 삽화가 전부 흐려진다.** 그래서 여기만 따로 올릴 여지를 남겨 둔다(전체 15장 중 3장이라
 * 더 비싼 모델을 써도 책값 영향이 작다). 지금은 LITE가 실측을 통과해 장면과 같은 값이다.
 */
export const CHARACTER_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.LITE;

/**
 * 본편 페이지 / 커버 / 미리보기용 model (Primary).
 */
export const PAGE_MODEL_PRIMARY: ImageModel = IMAGE_MODELS.LITE;

/**
 * Fallback model (모든 곳에서 공통).
 *
 * 🔴 **PRIMARY와 달라야 한다.** 같으면 폴백이 자기 자신이 되어 배관만 있고 실효가 0이다
 * (2026-08-30 이전 상태가 그랬다). FLASH는 공식 후속 GA라 LITE가 죽어도 살아 있을 가능성이
 * 가장 높고, 같은 프롬프트·같은 참조로 실측을 통과했다 — 비싸지만 언제든 켤 수 있는 안전판.
 */
export const FALLBACK_MODEL: ImageModel = IMAGE_MODELS.FLASH;
