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
  const name = childName?.trim();
  if (language === "en") {
    const together = THEME_TOGETHER_EN[key] ?? FALLBACK_TOGETHER_EN;
    return `${name ? `${name}, ` : ""}${together} was the best! Now let's make our story into a picture book!`;
  }
  const together = THEME_TOGETHER[key] ?? FALLBACK_TOGETHER;
  return `${name ? `${name}, ` : ""}${together} 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!`;
}

/** 가드 테스트용 — 저작 테마 키 전수. 두 언어가 같은 테마를 덮는지 테스트가 대조한다. */
export const WRAP_UP_THEMES = Object.keys(THEME_TOGETHER);
export const WRAP_UP_THEMES_EN = Object.keys(THEME_TOGETHER_EN);
