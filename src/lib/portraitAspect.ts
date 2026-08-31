/**
 * 캐릭터 초상의 화면비 — **화면 쪽 단일 소스.**
 *
 * ## 왜 생겼나 (2026-08-31 편집장 "위아래가 짤려서 그림이 보여져")
 * 초상 화면비를 아는 곳이 세 군데였고 셋 다 서로를 몰랐다.
 *   ① 생성: `generate-character-images`의 프롬프트 **산문** 한 줄
 *   ② 폴백: `crossProviderSizeFor("3:4")` 하드코딩
 *   ③ 화면: 컴포넌트마다 `aspect-[3/4]` / `h-32 w-24` 하드코딩
 * 모델을 바꾸자(2026-08-30 LITE 배정) ①이 조용히 무너졌다 — 실측으로 구 모델은 1024×1024,
 * 신 모델은 784×1360이었고 **어느 쪽도 3:4가 아니었다.** ③은 그것을 `object-cover`로
 * 잘라냈다(= 편집장이 본 화면).
 *
 * 이제 값의 주인은 `supabase/functions/_shared/prompts/imageGenerationConfig.ts`의
 * `PORTRAIT_ASPECT_RATIO` 하나이고, 이 파일은 그것을 CSS로 옮긴 사본이다.
 * **두 값이 어긋나면 `portraitAspect.test.ts`가 막는다** — 사본을 두면서 드리프트를
 * 막는 방법은 주석이 아니라 게이트다.
 *
 * (런타임 import로 합치지 않는 이유: 이 상수를 쓰는 곳은 전부 컴포넌트인데, Edge용 `.ts`
 *  경로를 프런트 번들 그래프에 넣는 것보다 «값 하나 + 대조 테스트»가 싸다.)
 */

/** CSS `aspect-ratio` 값. Tailwind 임의값이 아니라 style로 넣는다 — JIT는 동적 값을 못 굽는다. */
export const PORTRAIT_ASPECT_CSS = "3 / 4";

/**
 * 초상을 **자르지 않고** 담는 규약.
 *
 * `object-contain`인 이유: 위 상수는 «앞으로 생성될» 초상의 비율이고, 이미 만들어진 초상은
 * 못 고친다(1024×1024 · 784×1360이 버킷에 남아 있다). 비율이 맞는 초상에서는 contain과
 * cover가 완전히 같은 그림이고, 어긋난 초상에서만 **얼굴이 잘리는 대신 여백이 남는다.**
 * 여백 > 잘린 얼굴 — 이 화면은 아이가 자기 주인공을 처음 만나는 자리다.
 *
 * ⚠️ 그 여백을 채우는 색은 **순백**(`bg-card`)으로 고정한다. 초상 생성 규약이 «pure white
 *    #FFFFFF» 배경이라(`generate-character-images` GLOBAL_RULES 3), 다른 흰색(예: `--paper`
 *    40 50% 98%)을 깔면 액자 안에서 초상 배경과 톤이 갈려 **이음매가 보인다.**
 */
export const PORTRAIT_FIT_CLASS = "object-contain";
