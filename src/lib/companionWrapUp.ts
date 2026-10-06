/**
 * companionWrapUp.ts — Q10 답변 직후 나오는 **대화의 마지막 문장**.
 *
 * 아이가 챗에서 보는 진짜 마지막 문구다. 기존에는 StoryStudio에 한 줄로 하드코딩돼
 * 전 테마가 "너와 함께한 **모험** 최고였어"라고 말했다 — family(집에서 보낸 하루)·
 * growth(도전)·friendship(놀이)에는 어긋난다.
 *
 * ⚠️ 프론트 전용 카피다 — Edge 팔레트(companionPalette)는 이 문구를 갖고 있지 않고,
 *    프론트는 팔레트를 import하지 않는다(번들 경계). 이 저장소의 기존 관례
 *    (`companionBranchFallback.ts` = 렌더러 문구의 프론트 복사본 + drift 가드)를 따른다.
 *
 * 📢 문구 수정 시: 읽어주기 오디오는 텍스트 해시 캐시라 자동 재합성 — 별도 작업 불필요.
 */

/** 테마별 "무엇을 함께했는가" — 문장 나머지는 공통(형식 반복 = 자산, 보이스바이블 C1). */
const THEME_TOGETHER: Record<string, string> = {
  adventure: "너와 함께한 모험",
  magic: "너와 함께한 마법",
  family: "너와 함께한 오늘 하루",
  friendship: "너와 함께 논 오늘",
  growth: "너와 함께한 도전",
  nature: "너와 함께한 산책",
};

/** 미저작·오타 테마의 바닥값 — 기존 문구와 동일해 회귀가 없다. */
const FALLBACK_TOGETHER = "너와 함께한 시간";

/**
 * [영어 챗 P5] 같은 자리의 영어 — 「무엇을 함께했는가」만 갈리고 나머지는 공통이다.
 * 형식이 반복되는 것은 결함이 아니라 자산이다(보이스바이블 C1) — 한국어와 같은 규칙을 지켰다.
 * ⚠️ `challenge`는 안 쓴다 — 4~8세에겐 낱말이 무겁다. 「trying new things」가 같은 뜻이다.
 */
const THEME_TOGETHER_EN: Record<string, string> = {
  adventure: "the adventure with you",
  magic: "the magic with you",
  family: "today with you",
  friendship: "playing with you today",
  growth: "trying new things with you",
  nature: "the walk with you",
};

/** 영어 바닥값 — 한국어와 같은 자리. */
const FALLBACK_TOGETHER_EN = "the time with you";

/**
 * companion 챗 마무리 멘트.
 * @param theme  storyTheme (adventure·magic·family·friendship·growth·nature)
 * @param childName 아이(작가) 이름 — 없으면 호명 생략
 * @param language 책 언어. `en`만 영어, 나머지는 전부 한국어로 떨어진다
 */
export function companionWrapUpText(
  theme: string | undefined,
  childName?: string,
  language?: string,
): string {
  const key = (theme ?? "").trim();
  /**
   * 🔴 **이름을 부르지 않는다** (2026-10-07 · 편집장 「이름이 절대로 챗 안에 안 들어가게」).
   *
   * 이 한 줄이 **챗에 남아 있던 유일한 이름 호명**이었다. ADR-0048(밀리 승격)이 Q1~Q10 의
   * 이름 토큰을 24→0 으로 걷었는데 피날레는 그 범위 밖이라 살아남았다.
   *
   * 그 잔존이 두 가지를 동시에 망가뜨렸다:
   *  ⑴ **프라이버시** — 이 줄은 버블 경로로 승격돼 턴 TTS 를 탄다. 턴 캐시가 이름을 안 보게
   *     바뀐 뒤에는 아이 **실명이 든 문장의 해시**가 공개 버킷에 생겼다(q9 membership oracle).
   *     지금은 Edge 가 전역에 안 쓰게 고쳤지만, **애초에 이름이 없으면 그 걱정이 없다.**
   *  ⑵ **속도** — 이름이 들면 문장이 아이마다 달라 **씨딩이 불가**하고, 그래서 매 세션 콜드
   *     8.5~29.5초다. 대기 상한이 8초이므로 이 줄은 **늘 무음**이었고, 제목 팝업이 그 낭독을
   *     기다리느라 늦게 떴다(편집장 「제목 고르는 팝업이 너무 늦게 뜬다」의 측정된 원인).
   *     이름을 빼면 테마당 한 줄로 수렴해 **12줄만 씨딩하면 전 사용자가 캐시 히트**다.
   *
   * ⚠️ `childName` 인자는 **남긴다** — 호출부(`StoryStudio`)·테스트의 시그니처를 건드리지 않고,
   *    되돌리고 싶으면 이 함수 안에서만 되살릴 수 있게. 쓰이지 않는 것을 `void` 로 명시한다.
   */
  void childName;
  if (language === "en") {
    const together = THEME_TOGETHER_EN[key] ?? FALLBACK_TOGETHER_EN;
    return `${together.charAt(0).toUpperCase()}${together.slice(1)} was the best! Now let's make our story into a picture book!`;
  }
  const together = THEME_TOGETHER[key] ?? FALLBACK_TOGETHER;
  return `${together} 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!`;
}

/** 가드 테스트용 — 저작 테마 키 전수. 두 언어가 같은 테마를 덮는지 테스트가 대조한다. */
export const WRAP_UP_THEMES = Object.keys(THEME_TOGETHER);
export const WRAP_UP_THEMES_EN = Object.keys(THEME_TOGETHER_EN);
